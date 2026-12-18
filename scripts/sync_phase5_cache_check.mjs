import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createScopedHistory } from '../src/sync/scoped-transport.mjs';
import { cloneBoundedSyncJson } from '../src/sync/causal-prototype.mjs';
import { fixture, id } from '../prototypes/sync-v2/fixture.mjs';

const f = await fixture(12);
const vault = f.root.vault;
const files = new Map();
let reads = 0;
const adapter = {
  stat: async (name) =>
    files.has(name) ? { type: 'file', size: files.get(name).length, mtime: 1 } : { type: 'folder' },
  list: async () => ({ files: [...files.keys()], folders: [] }),
  readBinary: async (name) => {
    reads++;
    return files.get(name);
  },
};
const open = () => createScopedHistory(adapter, vault);
const h = open();
const sha = (raw) => createHash('sha256').update(raw).digest('hex');
function put(record, nonce = 1) {
  const raw = Buffer.from(JSON.stringify(cloneBoundedSyncJson(record)));
  const name = h.directory + '/' + record.id + '.' + sha(raw) + '.' + id(nonce) + '.json';
  files.set(name, raw);
  return name;
}
const [root, edit] = f.history(0);
const path = put(root),
  second = put(edit);
const cold = await h.scan();
assert.equal(h.cacheInfo().hits, 0);
const warm = await h.scan();
assert.deepEqual(warm, cold);
assert.equal(h.cacheInfo().hits, 2);
assert.equal(reads, 4);
warm.records[0].contract.scope.include.length = 0;
assert.deepEqual(await h.scan(), cold);
const raw = await h.scan({ captureRaw: true });
assert.equal(raw.rawContents[0].hash, sha(files.get(path)));
assert.equal(raw.rawContents[0].hex.join(''), files.get(path).toString('hex'));
const original = files.get(path);
files.set(path, Buffer.from(original.toString().replace('"user"', '"test"')));
assert.equal(files.get(path).length, original.length);
assert.equal((await h.scan()).blockers[0].reason, 'scoped-unverified-partial');
assert.equal(h.cacheInfo().hits, 1);
files.set(path, original);
assert.deepEqual(await h.scan(), cold);
assert.equal(h.cacheInfo().hits, 1);
files.delete(second);
assert.equal((await h.scan()).records.length, 1);
put(edit);
assert.deepEqual(await h.scan(), cold);
assert.equal(h.cacheInfo().hits, 1);
const copy = put(root, 2);
files.set(copy, original.subarray(0, 23));
assert.equal((await h.scan()).blockers.length, 0);
files.delete(path);
assert.equal((await h.scan()).blockers[0].ownPrefix, false);
assert.equal((await h.scan({ intent: root })).blockers[0].ownPrefix, true);
files.delete(copy);
put(root);
const invalid = put({ ...root, protocol: 2 });
for (let n = 0; n < 2; n++) assert.equal((await h.scan()).blockers[0].reason, 'scoped-envelope');
files.delete(invalid);
put({ ...root, intent: 'resolution' });
assert.equal(f.plan((await h.scan()).records).kind, 'blocked');
assert.equal(f.plan((await h.scan()).records).kind, 'blocked');
files.clear();
for (let n = 1; n <= 130; n++) put(f.scope(n));
const full = await h.scan();
assert.equal(full.records.length, 130);
assert.deepEqual(await h.scan(), full);
assert.equal(h.cacheInfo().hits, 128);
const fresh = open();
assert.deepEqual(await fresh.scan(), full);
assert.equal(fresh.cacheInfo().hits, 0);
files.clear();
// Exercise the byte cap before the entry cap, with valid wire records.
const largeBasis = {
  ...root.graphBasis,
  files: Array.from({ length: 400 }, (_, i) => ({
    structureHash: 'a'.repeat(64),
    path: 'Synthetic/' + i + '.md',
  })),
};
for (let n = 1; n <= 110; n++) put({ ...f.scope(n), graphBasis: largeBasis });
const large = await h.scan();
assert.equal(large.records.length, 110);
assert.ok(large.inventory.reduce((sum, r) => sum + r.bytes, 0) > 4 * 1024 * 1024);
assert.ok(h.cacheInfo().bytes <= 4 * 1024 * 1024 && h.cacheInfo().entries < 110);
assert.deepEqual(await h.scan(), large);
assert.equal(h.cacheInfo().hits, h.cacheInfo().entries);
files.clear();
await h.scan();
assert.deepEqual(h.cacheInfo(), { entries: 0, bytes: 0, hits: 0 });
console.log(
  'Scoped cache: fresh reads, immutable results, damage, prefixes, conflicts, eviction and restart passed.',
);

if (process.argv.includes('--measure')) {
  const real = await fixture(114);
  for (const record of real.history(54)) put(record);
  const sample = open();
  const expected = await sample.scan();
  const coldMs = [],
    warmMs = [];
  for (let i = 0; i < 9; i++) {
    for (const target of i % 2 ? [coldMs, warmMs] : [warmMs, coldMs]) {
      const history = target === coldMs ? open() : sample;
      const start = performance.now();
      const result = await history.scan();
      target.push(performance.now() - start);
      assert.deepEqual(result, expected);
    }
  }
  const median = (a) => Number(a.sort((x, y) => x - y)[4].toFixed(2));
  console.log({ coldMs: median(coldMs), warmMs: median(warmMs), ...sample.cacheInfo() });
}
