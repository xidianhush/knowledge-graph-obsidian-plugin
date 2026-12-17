// In-memory experiment only. The original history remains authoritative.
// Count the digest of the original record too, so a well-formed but wrong
// reference cannot silently change a layout. No encoder enters the plugin.
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { cloneBoundedSyncJson } from '../../src/sync/causal-prototype.mjs';

const bytes = (value) => Buffer.from(JSON.stringify(cloneBoundedSyncJson(value)));
const digest = (value) => createHash('sha256').update(bytes(value)).digest('hex');
const size = (rows) => rows.reduce((total, r) => total + bytes(r).length, 0);
function pack(rows) {
  const seen = new Set();
  return rows.map((record) => {
    const ref = digest(record.graphBasis);
    if (seen.has(ref)) return { ...record, graphBasis: { ref, original: digest(record) } };
    seen.add(ref);
    return record;
  });
}
function expand(rows) {
  const table = new Map();
  for (const { graphBasis: b } of rows) if (!b.ref) table.set(digest(b), b);
  return rows.map((r) => {
    const { ref, original } = r.graphBasis;
    if (!ref) return r;
    if (!table.has(ref)) throw Error('missing-basis');
    const record = { ...r, graphBasis: table.get(ref) };
    if (digest(record) !== original) throw Error('record-mismatch');
    return record;
  });
}
export function evaluate(rows, readers) {
  const before = rows.map(digest);
  const packed = pack(rows);
  const restored = expand(structuredClone(packed).reverse()).reverse();
  assert.deepEqual(restored.map(digest), before);
  const victim = packed.find((r) => r.graphBasis.ref);
  assert.ok(victim);
  for (const api of readers) {
    assert.throws(() => api.validateScopedRecord(victim, { vault: victim.vault }));
    for (const r of restored) api.validateScopedRecord(r, { vault: r.vault });
  }
  assert.throws(() => expand(packed.slice(1)), /missing-basis/);
  const damaged = structuredClone(packed);
  damaged[0].graphBasis.geometryHash = '0'.repeat(64);
  assert.throws(() => expand(damaged), /missing-basis/);
  const alternate = packed.find(
    (r) => !r.graphBasis.ref && digest(r.graphBasis) !== victim.graphBasis.ref,
  );
  if (alternate) {
    const wrong = structuredClone(packed);
    wrong.find((r) => r.id === victim.id).graphBasis.ref = digest(alternate.graphBasis);
    assert.throws(() => expand(wrong), /record-mismatch/);
  }
  assert.deepEqual(rows.map(digest), before);
  return {
    records: rows.length,
    bases: packed.filter((r) => !r.graphBasis.ref).length,
    original: size(rows),
    packed: size(packed),
  };
}
