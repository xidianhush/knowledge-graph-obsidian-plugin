import assert from 'node:assert/strict';
import { refreshDevice } from './sync-structure-refresh-helpers.mjs';
import { createLayoutEditor, createLayoutModel } from '../dist/graph-core.mjs';

function notes(count, perFolder) {
  return Array.from({ length: count }, (_, i) =>
    Array.from({ length: perFolder }, (_, j) => ({
      path: 'Group/' + String.fromCharCode(65 + i) + '/Item' + j + '.md',
      text: '# Header\n## X\n# End',
    })),
  ).flat();
}
const accepted = (d) => d.host.scopeState().accepted;
const rule = (folder, n) =>
  Array.from({ length: n }, (_, j) => ({
    kind: 'note',
    path: 'Group/' + folder + '/Item' + j + '.md',
  }));
async function change(d, rules) {
  const { settings, pipeline } = structuredClone(d.active());
  if (rules.length) pipeline.config.exclude_rules = rules;
  else delete pipeline.config.exclude_rules;
  const result = await d.host.saveSettings(
    { settings, pipeline },
    { persistScope: true, expectedIntent: null },
  );
  assert.equal(result.kind, 'saved', result.reason);
  await d.host.settled();
  await d.host.graphReady();
  await d.host.settled();
}
async function drag(d, folder = 'Group/A') {
  const { nodes, meta } = d.graph();
  const m = createLayoutModel(nodes, meta.layout_root_radius);
  const snapshot = d.host.store.snapshot();
  assert.equal(m.apply(structuredClone(snapshot)).skipped, 0);
  const editor = createLayoutEditor(nodes, meta.layout_root_radius);
  const node = nodes.find((n) => n.id === folder);
  const key = m.groupKey(node.id);
  assert.equal(editor.begin(node.id), null);
  editor.move(node.x + 12, node.y + 8);
  editor.commit();
  const record = m.capture(key);
  assert.ok(record);
  snapshot.groups[key] = record;
  snapshot.revision++;
  await d.host.saveLayout(snapshot);
  await d.host.settled();
  assert.deepEqual(accepted(d).snapshot.groups[key].points, record.points);
  return key;
}
async function scenario(count, perFolder, run) {
  const d = await refreshDevice({ files: notes(count, perFolder) });
  try {
    await d.host.startEasySync();
    await d.host.settled();
    const key = await drag(d);
    const points = (device) => accepted(device).snapshot.groups[key].points;
    await run(d, points, key);
  } finally {
    await d.close();
  }
}

await scenario(3, 2, async (d, points) => {
  const original = points(d);
  await change(d, rule('C', 1));
  const draft = d.host.store.snapshot();
  for (const p of Object.values(draft.groups)[0].points) [p.x, p.y] = [-p.y, p.x];
  draft.revision++;
  await d.host.saveLayout(draft);
  await d.host.settled();
  const newer = points(d);
  assert.deepEqual(newer, Object.values(draft.groups)[0].points);
  await change(d, []);
  assert.notDeepEqual(points(d), original, 'Must not overwrite a later drag');
  for (const [i, p] of points(d).entries())
    assert.ok(
      Math.hypot(p.x - newer[i].x, p.y - newer[i].y) < 0.01,
      'The newer orientation must survive geometry fitting',
    );
});

await scenario(5, 4, async (d, points) => {
  const original = points(d);
  for (const folder of ['A', 'B', 'C']) {
    await change(d, rule(folder, 3));
    await change(d, []);
    assert.deepEqual(points(d), original, 'Restoring the full scope left cumulative drift');
  }
});
console.log('Scope geometry: preserved newer drag, no drift for alternating exclusions');

await scenario(3, 2, async (pc, points) => {
  const original = points(pc);
  await change(pc, rule('C', 1));
  assert.notDeepEqual(points(pc), original);
  const peer = await refreshDevice({ transport: pc.transport, files: pc.files });
  try {
    await peer.host.startEasySync();
    await peer.host.receive();
    await peer.host.settled();
    assert.deepEqual(points(peer), points(pc));
    await peer.reopen();
    await peer.host.resumeEasySync();
    await peer.host.settled();
    const n = accepted(peer).recordRefs.length;
    await change(peer, []);
    assert.deepEqual(
      points(peer),
      original,
      'Returning to full scope on a restarted peer must restore exact manual centers',
    );
    assert.equal(accepted(peer).recordRefs.length, n + 1);
    await pc.host.receive();
    await pc.host.settled();
    assert.deepEqual(points(pc), original);
    assert.equal(accepted(pc).recordRefs.length, n + 1);
  } finally {
    await peer.close();
  }
});
console.log('Scope geometry: restored exact centers across peer restart');

// The excluded note may change while absent. Even if its radius stays the
// same, a new outline invalidates the older graph basis.
await scenario(3, 2, async (d, points) => {
  const original = points(d);
  await change(d, rule('C', 1));
  d.change('# Renamed\n## X\n# End', 'Group/C/Item0.md');
  await d.host.graphReady();
  await d.host.settled();
  const hidden = points(d);
  await change(d, []);
  assert.notDeepEqual(points(d), original);
  assert.ok(points(d).every((p, i) => Math.hypot(p.x - hidden[i].x, p.y - hidden[i].y) < 0.01));
});
console.log('Scope geometry: changed outline rejected stale centers');
// A near-converged partial scope must not trigger cross-parent repacking.
await scenario(5, 4, async (d, points) => {
  const original = points(d);
  await change(d, rule('A', 3));
  await change(d, rule('B', 3));
  const max = Math.max(
    ...points(d).map((p) => {
      const q = original.find((q) => q.id === p.id);
      return Math.hypot(p.x - q.x, p.y - q.y);
    }),
  );
  console.log('Partial scope displacement', max);
  assert.ok(max < 0.1, 'Unnecessary cross-parent jump in a partial scope');
  await change(d, []);
  assert.deepEqual(points(d), original);
});
