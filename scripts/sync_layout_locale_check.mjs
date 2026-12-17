// A valid checkpoint can arrive in the sender's collation order.
import assert from 'node:assert/strict';
import { createLayoutModel } from '../dist/graph-core.mjs';
import { probeSchema3Snapshot, validateSchema3Snapshot } from '../src/sync/layout-prototype.mjs';

const ids = ['\u963f', '\u4e2d', '\u516b'];
const nodes = () => ids.map((id, i) => ({
  kind: 'folder', id, path: id, r: 60 + 20 * i, x: 300 * (i - 1), y: 0,
}));
const make = () => createLayoutModel(nodes(), 1000);
const record = make().capture('root', true);
for (const point of record.points) point.y = 0.20 + point.x / 4;
const expected = new Map(record.points.map(p => [p.id, p]));
for (const locale of ['zh-CN', 'en-US', 'zh-TW', 'reverse']) {
  const cmp = new Intl.Collator(locale === 'reverse' ? 'en-US' : locale).compare;
  const data = structuredClone(record);
  for (const a of [data.shape, data.points]) {
    if (locale === 'reverse') a.reverse();
    else a.sort((x, y) => cmp(x.id, y.id));
  }
  const snap = validateSchema3Snapshot({schemaVersion: 3, revision: 1, groups: {root: data}, structures: {}});
  const before = JSON.stringify(snap);
  const live = nodes(), model = createLayoutModel(live, 1000);
  assert.deepEqual(model.apply(snap), {restored: 1, skipped: 0}, locale);
  for (const n of live) {
    const p = expected.get(JSON.stringify(['folder', n.path, '']));
    assert.equal(n.x, p.x * 1000);
    assert.equal(n.y, p.y * 1000);
  }
  assert.deepEqual(model.capture('root', true), data);
  assert.deepEqual(make().reconcile(snap).groups, snap.groups);
  assert.equal(probeSchema3Snapshot(snap, make).ok, true);
  assert.equal(JSON.stringify(snap), before);
  for (const damage of [
    d => {d.points.reverse();},
    d => {d.shape[0].r += 0.01;},
    d => {d.shape[1].id = d.points[1].id = d.shape[0].id;},
    d => {d.shape[1].id = d.points[1].id = 'foreign';},
    d => {d.points[0].x = 1.1;},
    d => {d.points[1].x = d.points[0].x; d.points[1].y = d.points[0].y;},
  ]) {
    const bad = structuredClone(snap);
    damage(bad.groups.root);
    assert.deepEqual(model.apply(bad), {restored: 0, skipped: 1});
    assert.deepEqual(live, nodes());
  }
}
console.log('Cross-locale layout order and rejection guards passed.');
