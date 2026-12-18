// Run after scripts/sync_repair_native_check.py --phase6, passing its generated run name.
import { prepare, source } from './phase6.mjs';
import assert from 'node:assert/strict';
const run = process.argv[2];
const { entries, fingerprint } = await source(run);
assert.equal(entries.size, 129);
const base = '/Documents/KM Phase 6';
const dirs = new Set([base, base + '/.obsidian']);
const file = new Map();
const afc = {
  listdir: async () => ['.obsidian', 'other.md'],
  exists: async (p) => dirs.has(p) || file.has(p),
  isdir: async (p) => dirs.has(p),
  mkdir: async (p) => dirs.add(p),
  setFileContents: async (p, b) => {
    assert.ok(p.startsWith(base + '/') && !file.has(p));
    file.set(p, b);
  },
  getFileContents: async (p) => file.get(p),
};
await assert.rejects(prepare(afc, run, fingerprint), /not a fresh/);
assert.equal(file.size, 0);
afc.listdir = async () => ['.obsidian'];
await assert.rejects(prepare(afc, run, 'wrong'));
assert.equal(file.size, 0);
assert.equal((await prepare(afc, run, fingerprint)).verified, 129);
await assert.rejects(prepare(afc, run, fingerprint), /already exists/);
assert.equal(file.size, 129);
assert.ok(!file.has(base + '/.obsidian/community-plugins.json'));
assert.ok(!file.has(base + '/.obsidian/plugins/knowledge-graph-smoke/data.json'));
for (const [name, b] of entries) assert.deepEqual(file.get(base + '/' + name), b);
console.log('KM6 guarded install and readback passed');
