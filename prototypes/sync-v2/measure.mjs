import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { engines, bytes, encode, use, digest } from './wire.mjs';

const out = new URL('../../.local/phase4/', import.meta.url);
const median = (arr) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)];
const round = (n) => Number(n.toFixed(2));
const measure = (fn) => {
  const start = performance.now();
  const result = fn();
  return [result, performance.now() - start];
};
const total = (updates, count) => updates.reduce((sum, u) => sum + count(u.data), 0);
const sum = (updates) => total(updates, (b) => b.length);
const zipped = (updates) => total(updates, (b) => gzipSync(b).length);

// Separate storage experiment. Only reference an identical basis already
// present in the root. Expand and verify it before the production planner.
function compact(records) {
  const ref = digest(bytes(records[0].graphBasis));
  return records.map((r, i) =>
    i && digest(bytes(r.graphBasis)) === ref ? { ...r, graphBasis: { ref } } : r,
  );
}
function expand(records) {
  const table = new Map();
  for (const { graphBasis: b } of records) if (!b.ref) table.set(digest(bytes(b)), b);
  return records.map((r) => {
    if (!r.graphBasis.ref) return r;
    const basis = table.get(r.graphBasis.ref);
    if (!basis) throw Error('missing-basis');
    return { ...r, graphBasis: basis };
  });
}
function benchmark(f, history, mode, factory) {
  const inputs = mode === 'full' ? history : compact(history);
  const writes = [],
    reads = [],
    plans = [];
  let updates;
  for (let trial = 0; trial < 6; trial++) {
    const [frames, write] = measure(() => encode(factory, inputs));
    updates = frames;
    const [records, read] = measure(() =>
      use(factory, frames, (p) => {
        const received = p.read();
        return mode === 'full' ? received : expand(received);
      }),
    );
    assert.deepEqual(records, history);
    const [result, plan] = measure(() => f.plan(records));
    assert.equal(result.kind, 'candidate', result.reason);
    assert.equal(Object.keys(result.proposal.groups).length, 9);
    if (trial) {
      writes.push(round(write));
      reads.push(round(read));
      plans.push(round(plan));
    }
  }
  return {
    bytes: sum(updates),
    gzipPerFileTotal: zipped(updates),
    writeMs: median(writes),
    readMs: median(reads),
    planMs: median(plans),
    samples: { writes, reads, plans },
  };
}

// Separate lower-bound experiment. No application history, identity or
// dependency checks. Never treat this as a replacement for verified replay.
function registerCosts(factory, records) {
  const sender = factory(),
    receiver = factory();
  try {
    const first = records[0],
      updates = [sender.set('scope', bytes(first))];
    const expected = new Map();
    for (const record of records.slice(1)) {
      for (const c of record.operation.changes) {
        const body = bytes({
          value: c.value,
          structures: c.value.note
            ? { [c.value.note]: record.operation.structures[c.value.note] }
            : {},
        });
        updates.push(sender.set(c.group, body));
        expected.set(c.group, digest(body));
      }
    }
    for (const u of updates) receiver.apply(u);
    const snapshot = receiver.snapshot();
    receiver.restore(snapshot);
    for (const [key, value] of expected) assert.equal(digest(receiver.get(key)), value);
    return {
      updates: updates.length,
      bytes: updates.reduce((n, u) => n + u.length, 0),
      snapshotBytes: snapshot.length,
    };
  } finally {
    sender.close();
    receiver.close();
  }
}
export async function bench(f, checks) {
  mkdirSync(out, { recursive: true });
  const versions = JSON.parse(
    readFileSync(new URL('./package.json', import.meta.url)),
  ).dependencies;
  const report = {
    node: process.version,
    platform: process.platform,
    versions,
    totals: f.totals,
    checks,
    workloads: [],
  };
  for (const edits of [0, 18, 54]) {
    const records = f.history(edits);
    const packed = compact(records);
    assert.deepEqual(expand([...packed].reverse()).reverse(), records);
    assert.throws(() => expand(packed.slice(1)), /missing-basis/);
    assert.throws(
      () =>
        expand([
          { ...packed[0], graphBasis: { ...f.basis, geometryHash: 'a'.repeat(64) } },
          packed[1],
        ]),
      /missing-basis/,
    );
    const row = { edits, records: records.length, full: {}, reference: {}, direct: {} };
    for (const [name, factory] of Object.entries(engines)) {
      const frames = encode(factory, packed);
      assert.deepEqual(
        use(factory, frames.slice().reverse(), (p) => expand(p.read())).reverse(),
        records,
      );
      for (const mode of ['full', 'reference']) {
        const stats = benchmark(f, records, mode, factory);
        row[mode][name] = stats;
        console.log(
          edits,
          mode,
          name,
          stats.bytes,
          stats.gzipPerFileTotal,
          stats.writeMs,
          stats.readMs,
          stats.planMs,
        );
      }
      if (factory) row.direct[name] = registerCosts(factory, records);
    }
    report.workloads.push(row);
  }
  writeFileSync(new URL('comparison.json', out), JSON.stringify(report, null, 2) + '\n');
}
