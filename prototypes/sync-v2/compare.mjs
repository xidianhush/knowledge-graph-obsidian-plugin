import assert from 'node:assert/strict';
import { fixture, recovery } from './fixture.mjs';
import { engines, bytes, encode, use, digest } from './wire.mjs';
import { bench } from './measure.mjs';

const equal = assert.deepStrictEqual;
const small = await fixture(12),
  original = await fixture(),
  renamed = await fixture(114, true),
  expanded = await fixture(120, true);
const { records, source } = recovery(original, renamed, expanded);
const { root, layout, change, scope, plan, groups } = small;
const a = layout(2, [1], [change(0, 0.2)]),
  b = layout(3, [1], [change(1, 0.4)]);
const overlap = layout(3, [1], [change(0, 0.7)]),
  reset = layout(3, [1], [change(0, null)]);
const chosen = layout(4, [2, 3], [change(0, 0.2)], 'resolution');
const secondScope = expanded.scope(3, [1]);
const firstScope = original.scope(2, [1]);
const coords = (s) =>
  Object.fromEntries(
    Object.entries(s.groups).map(([k, g]) => [k, g.points.map((p) => [p.x, p.y])]),
  );

// Probe a direct group register separately. An explicit reset is encoded as
// a value (null) so an edit-vs-reset race can be reviewed like two edits.
function direct(factory, other) {
  const left = factory(),
    right = factory(),
    observer = factory();
  try {
    const key = groups[0],
      init = left.set(key, bytes(change(0, 0.1)));
    right.apply(init);
    const u = left.set(key, bytes(change(0, 0.2))),
      v = right.set(key, bytes(other));
    left.apply(v);
    right.apply(u);
    for (const x of [v, u, u, init, v]) observer.apply(x);
    const view = (doc) => doc.values(key).map(digest).sort();
    equal(view(left), view(right));
    equal(view(observer), view(left));
    equal(digest(left.get(key)), digest(right.get(key)));
    const visible = view(left);
    observer.restore(left.snapshot());
    equal(view(observer), visible);
    const decision = left.set(key, bytes(change(0, 0.2)));
    observer.apply(decision);
    right.apply(decision);
    equal(view(right), [digest(bytes(change(0, 0.2)))]);
    equal(view(observer), view(right));
    return visible.length;
  } finally {
    for (const d of [left, right, observer]) d.close();
  }
}

function checks(factory) {
  const passed = [];
  const check = (label, fn) => {
    fn();
    passed.push(label);
  };
  const base = encode(factory, [root]);
  const branch = (r) => use(factory, base, (p) => p.put(r));
  const x = branch(a),
    y = branch(b),
    z = branch(overlap);
  const replay = (updates, planner = plan) => use(factory, updates, (p) => planner(p.read()));
  check('offline-disjoint', () => {
    const r = replay([...base, x, y]);
    equal(r.kind, 'candidate');
    equal(r.proposal.groups[groups[0]], a.operation.changes[0].value);
    equal(r.proposal.groups[groups[1]], b.operation.changes[0].value);
    equal(replay([y, x, ...base, y, x]).proposal, r.proposal);
  });
  check('concurrent-same-group', () => {
    for (const order of [
      [x, z],
      [z, x],
    ]) {
      const r = replay([...base, ...order]);
      equal(r.kind, 'layout-review');
      equal(r.retained.length, 3);
    }
  });
  check('explicit-resolution', () => {
    const resolution = use(factory, [...base, x, z], (p) => p.put(chosen));
    const r = replay([resolution, x, ...base, z, resolution]);
    equal(r.kind, 'candidate');
    equal(r.proposal.groups[groups[0]], a.operation.changes[0].value);
  });
  check('linked-groups', () => {
    const linked = branch(layout(2, [1], [change(0, 0.2), change(1, 0.4)]));
    const r = replay([...base, linked, z]);
    equal(r.kind, 'layout-review');
    assert.ok(
      !Object.hasOwn(r.proposal.groups, groups[1]),
      'Do not silently apply half of an atomic edit',
    );
    const full = layout(4, [2, 3], [change(0, 0.7), change(1, 0.4)], 'resolution');
    const merged = use(factory, [...base, linked, z], (p) => p.put(full));
    const final = replay([merged, z, linked, ...base]);
    equal(final.kind, 'candidate');
    equal(Object.keys(final.proposal.groups).length, 2);
  });
  check('reset-vs-edit', () => equal(replay([x, branch(reset), ...base]).kind, 'layout-review'));
  check('scope-vs-scope', () =>
    equal(replay([branch(firstScope), ...base, branch(secondScope)]).kind, 'scope-review'),
  );
  check('scope-vs-layout', () =>
    equal(replay([x, ...base, branch(secondScope)]).kind, 'scope-review'),
  );
  check('id-collision', () =>
    equal(
      replay([...base, x, branch(layout(2, [1], [change(0, 0.5)]))]).reason,
      'scoped-id-conflict',
    ),
  );
  check('truncated-and-restored', () =>
    use(factory, base, (p) => {
      assert.throws(() => p.receive({ ...x, data: x.data.slice(0, -1) }), /corrupt-file/);
      equal(p.read().length, 1);
      p.receive(x);
      equal(plan(p.read()).kind, 'candidate');
    }),
  );
  check('missing-parent-restart', () => {
    const r = encode(factory, small.history(2));
    const partial = [r[0], r[1], r[3]];
    const wait = () => {
      try {
        return replay(partial).kind;
      } catch (e) {
        if (e.message === 'incomplete-inventory' || e.message === 'missing-dependency')
          return 'waiting';
        throw e;
      }
    };
    equal(wait(), 'waiting');
    equal(replay([...partial, r[2]]).proposal, replay(r).proposal);
  });
  check('missing-note', () =>
    equal(
      replay([...base, x], (r) => plan(r, { ...small.basis, files: small.basis.files.slice(1) }))
        .reason,
      'waiting-note',
    ),
  );
  check('invalid-geometry', () => {
    const bad = structuredClone(a);
    bad.operation.changes[0].value.points[0].x = 5;
    equal(replay([...base, branch(bad)]).kind, 'blocked');
  });
  const log = encode(factory, records);
  check('rename-before-review', () =>
    equal(replay(log.slice(0, 3), renamed.plan).reason, 'graph-incompatible'),
  );
  check('repair-restart-retry', () => {
    const updates = log.slice(0, 4);
    const retry = use(factory, updates, (p) => p.put(records[3]));
    equal(retry.hash, updates[3].hash);
    const result = replay([...updates, retry], renamed.plan);
    equal(result.kind, 'candidate');
    equal(result.retained.length, 4);
    equal(coords(result.proposal), coords(source));
  });
  check('expanded-scope-reverse-duplicate', () => {
    const r = replay([...log].reverse().concat(log), expanded.plan);
    equal(r.kind, 'candidate');
    equal(r.retained.length, 5);
    equal(r.selectedScope.contract.scope.include, ['Example/**', 'Projects/**']);
    equal(r.graphBasis.files.length, 120);
    equal(coords(r.proposal), coords(source));
  });
  return passed;
}
const results = {};
for (const [name, factory] of Object.entries(engines)) {
  const directValues = factory
    ? [direct(factory, change(0, 0.7)), direct(factory, change(0, null))]
    : null;
  if (factory) equal(directValues, name === 'automerge' ? [2, 2] : [1, 1]);
  const passed = checks(factory);
  results[name] = { directValues, passed };
  console.log(name, passed.length, 'scenarios passed. Direct map alternatives', directValues);
}
if (!process.argv.includes('--checks-only')) await bench(original, results);
