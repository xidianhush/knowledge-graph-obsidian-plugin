// Standalone characterization, not a requirement that future versions preserve drift.
// Run with node scripts/scope_geometry_probe.mjs after building the core.
import assert from 'node:assert/strict';
import { buildGraph } from '../dist/pipeline.mjs';
import { createLayoutEditor, createLayoutModel } from '../dist/graph-core.mjs';
import { scopedCheckpoint } from '../src/sync/scoped-host-bridge.mjs';
import { restoreScopeCenters } from '../src/sync/scope-geometry.mjs';
import { createScopeContract } from '../src/sync/scope-contract.mjs';
import { createGraphBasis } from '../src/sync/graph-basis.mjs';
import { probeSchema3Snapshot } from '../src/sync/layout-prototype.mjs';

function fixture(count, perFolder) {
  const dirs = Array.from({ length: count }, (_, i) => 'Group/' + String.fromCharCode(65 + i));
  const files = dirs.flatMap((dir) =>
    Array.from({ length: perFolder }, (_, i) => ({
      path: dir + '/Item' + i + '.md',
      text: '# Header\n## X\n# End',
    })),
  );
  function prepare(index, remove) {
    const rules = files
      .filter((f) => f.path.startsWith(dirs[index] + '/'))
      .slice(0, remove)
      .map((f) => ({ kind: 'note', path: f.path }));
    const graph = buildGraph({ files, config: { include: ['**'], exclude_rules: rules } });
    assert.equal(graph.nodes.filter((n) => n.kind === 'note').length, files.length - remove);
    const R = graph.meta.layout_root_radius;
    return {
      graph,
      rules,
      R,
      createModel: () => createLayoutModel(structuredClone(graph.nodes), R),
    };
  }
  const full = prepare(0, 0);
  const key = full.createModel().groupKey(dirs[0]);
  function drag(prepared, input) {
    const nodes = structuredClone(prepared.graph.nodes);
    const model = createLayoutModel(nodes, prepared.R);
    if (input) assert.equal(model.apply(structuredClone(input)).restored, 1);
    const editor = createLayoutEditor(nodes, prepared.R);
    const p = nodes.find((n) => n.id === dirs[0]);
    assert.equal(editor.begin(p.id), null);
    editor.move(p.x + 12, p.y + 8);
    editor.commit();
    const group = model.capture(key);
    assert.ok(group);
    return { schemaVersion: 3, revision: 1, groups: { [key]: group }, structures: {} };
  }
  return { full, key, prepare, drag };
}

function maxDistance(before, after) {
  assert.equal(before.points.length, after.points.length);
  return Math.max(
    ...before.points.map((p) => {
      const q = after.points.find((t) => t.id === p.id);
      return Math.hypot(q.x - p.x, q.y - p.y);
    }),
  );
}

// Exercise the publisher with a bounded two-record history for each round.
// Peer restart, transport and longer histories are covered by sync_scope_geometry_check.
async function describe(prepared) {
  const { nodes } = prepared.graph;
  const contract = createScopeContract({ include: ['**'], exclude_rules: prepared.rules });
  const graphBasis = await createGraphBasis({
    files: nodes.filter((n) => n.kind === 'note').map((n) => n.path),
    nodes,
    compatibility: contract.compatibility,
  });
  return { ...prepared, contract, graphBasis };
}
function returnToFull(current, reduced, full, hidden, checkGuards) {
  const record = (p, checkpoint, id, parents) => ({
    protocol: 1,
    kind: 'scope',
    intent: 'user',
    origin: null,
    id,
    parents,
    contract: p.contract,
    graphBasis: p.graphBasis,
    vault: 'a'.repeat(32),
    checkpoint,
  });
  const first = record(full, current, '1'.repeat(32), []);
  const second = record(hidden, reduced, '2'.repeat(32), [first.id]);
  const accepted = {
    heads: [second.id],
    snapshot: reduced,
    recordRefs: [first, second].map(({ id }) => ({ id })),
  };
  const index = new Map([
    [first.id, first],
    [second.id, second],
  ]);
  const safe = scopedCheckpoint(reduced, full);
  const restore = (records, state = accepted) =>
    restoreScopeCenters(state, records, full.contract, full, reduced, safe);
  if (checkGuards) {
    assert.deepEqual(restore(new Map([[second.id, second]])), safe, 'Missing prior record');
    assert.deepEqual(
      restore(index, { ...accepted, heads: [first.id, second.id] }),
      safe,
      'Ambiguous branch',
    );
    const decision = new Map(index);
    decision.set(second.id, { ...second, intent: 'resolution' });
    assert.deepEqual(restore(decision), safe, 'Do not cross a reviewed decision');
  }
  return restore(index);
}
async function assess(name, env, seed, changes, rounds = 100) {
  const { key } = env;
  const full = await describe(env.full);
  changes = await Promise.all(changes.map(describe));
  const distance = (a, b) => maxDistance(a.groups[key], b.groups[key]);
  function verify(snapshot, target) {
    assert.ok(snapshot.groups[key]);
    assert.equal(probeSchema3Snapshot(snapshot, target.createModel).restored, 1);
  }
  verify(seed, full);
  assert.deepEqual(scopedCheckpoint(seed, full), seed);
  let current = seed,
    peak = 0,
    lastChange = 0,
    maxStep = 0;
  const firstThree = [];
  for (let i = 0; i < rounds; i++) {
    const target = changes[i % changes.length];
    const reduced = scopedCheckpoint(current, target);
    verify(reduced, target);
    const next = returnToFull(current, reduced, full, target, i === 0);
    assert.deepEqual(next.groups[key].points, seed.groups[key].points);
    verify(next, full);
    const step = distance(current, next),
      total = distance(seed, next);
    if (i < 3) firstThree.push({ round: i + 1, step, total });
    if (step > 1e-8) lastChange = i + 1;
    peak = Math.max(peak, total);
    maxStep = Math.max(maxStep, step);
    current = next;
  }
  console.log(
    JSON.stringify({
      name,
      rounds,
      firstThree,
      lastChange,
      peak,
      maxStep,
      end: distance(seed, current),
    }),
  );
}

// Initial normalized centers from the six synthetic notes in the isolated cloud trial.
const small = fixture(3, 2);
const seed = small.drag(small.full);
const initial = seed.groups[small.key];
const centers = [
  [-0.017701242094473053, -0.5853559172924755],
  [-0.4515351820220039, 0.15830268698820674],
  [0.3628618174240221, 0.311889997459798],
];
initial.points.forEach((p, i) => {
  [p.x, p.y] = centers[i];
});
const hide = small.prepare(2, 1);
await assess('six-notes', small, seed, [hide]);
await assess('alternating-folders', small, seed, [hide, small.prepare(1, 1), small.prepare(0, 1)]);
const reduced = scopedCheckpoint(seed, hide);
const restored = scopedCheckpoint(reduced, small.full);
const edited = small.drag(hide, reduced);
const afterEdit = scopedCheckpoint(edited, small.full);
const accepts = (s, p) => probeSchema3Snapshot(s, p.createModel).ok;
assert.ok(accepts(edited, hide) && accepts(afterEdit, small.full));
// A geometric match alone cannot establish whether the user intended a newer position.
const editedDistance = maxDistance(reduced.groups[small.key], edited.groups[small.key]);
assert.ok(editedDistance > 0);
const geometryOnly = scopedCheckpoint(seed, small.full);
assert.deepEqual(geometryOnly, seed);
assert.notDeepEqual(geometryOnly.groups, afterEdit.groups);
console.log(
  JSON.stringify({
    originalValidWhileHidden: accepts(seed, hide),
    originalValidAfterReturn: accepts(seed, small.full),
    movedOnHide: reduced.groups[small.key].repair?.moved,
    movedOnReturn: restored.groups[small.key].repair?.moved,
    editWhileHidden: editedDistance,
    editEffectAfterReturn: maxDistance(restored.groups[small.key], afterEdit.groups[small.key]),
    overwrittenByUnconditionalRestore: maxDistance(
      geometryOnly.groups[small.key],
      afterEdit.groups[small.key],
    ),
  }),
);
for (const size of [4, 5]) {
  const env = fixture(size, 4);
  const targets = (size === 4 ? [0] : [0, 1, 2]).map((i) => env.prepare(i, 3));
  await assess('editor-' + size, env, env.drag(env.full), targets);
}
