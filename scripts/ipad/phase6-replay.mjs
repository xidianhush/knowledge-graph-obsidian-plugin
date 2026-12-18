// Replay only the two local, synthetic exchange artifacts. No device access.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { source } from './phase6.mjs';
import { replayFixture } from './replay-fixture.mjs';

const [run, editedName, resolvedName] = process.argv.slice(2);
const { entries } = await source(run);
const sha = (b) => createHash('sha256').update(b).digest('hex');
const fixture = Object.fromEntries(
  [...entries].filter(([n]) => n.endsWith('.md') || n.startsWith('Knowledge Map Sync/')),
);
const start = await replayFixture(fixture, 5);
assert.equal(Object.keys(start.layoutGroups).length, 9);
async function readExchange(name) {
  const match = /^exchange-([a-f0-9]{16})\.json$/.exec(name);
  assert.ok(match);
  const bytes = await readFile(new URL('../../.local/phase6/' + name, import.meta.url));
  assert.equal(sha(bytes).slice(0, 16), match[1]);
  const x = JSON.parse(bytes);
  assert.deepEqual(x.original, JSON.parse(JSON.stringify(start)));
  for (const [n, b] of Object.entries(fixture)) {
    if (n.startsWith('Knowledge Map Sync/')) assert.equal(x.ops[n], b.toString('base64'));
  }
  const added = Object.keys(x.ops).filter((k) => !Object.hasOwn(fixture, k));
  assert.deepEqual(added.sort(), [...x.extra].sort());
  const files = { ...fixture };
  for (const n of added) {
    const m =
      /^Knowledge Map Sync\/scoped-v1\/([0-9a-f]{32})\/ops\/([0-9a-f]{32})\.([0-9a-f]{64})\.[0-9a-f]{32}\.json$/.exec(
        n,
      );
    assert.ok(m);
    const raw = Buffer.from(x.ops[n], 'base64');
    assert.equal(sha(raw), m[3]);
    const op = JSON.parse(raw);
    assert.equal(op.vault, m[1]);
    assert.equal(op.id, m[2]);
    files[n] = raw;
  }
  const rebuilt = await replayFixture(files, 5 + added.length);
  assert.deepEqual(JSON.parse(JSON.stringify(rebuilt)), x.updated);
  return x;
}
const edit = await readExchange(editedName),
  resolved = await readExchange(resolvedName);
for (const [n, b] of Object.entries(edit.ops)) assert.equal(resolved.ops[n], b);
const delta = Object.keys(resolved.ops).filter((n) => !Object.hasOwn(edit.ops, n));
assert.equal(delta.length, 2);
const records = Object.entries(resolved.ops)
  .filter(([n]) => n.includes('/scoped-v1/'))
  .map(([, b]) => JSON.parse(Buffer.from(b, 'base64')));
const decisions = records.filter((r) => r.intent === 'resolution');
assert.equal(decisions.length, 1);
const decision = decisions[0];
assert.equal(decision.kind, 'scope');
const before = records.filter((r) => r.id !== decision.id);
const parents = new Set(before.flatMap((r) => r.parents));
const heads = before.filter((r) => !parents.has(r.id));
assert.equal(heads.length, 2);
assert.deepEqual([...decision.parents].sort(), heads.map((r) => r.id).sort());
assert.deepEqual(resolved.updated.layoutGroups, edit.updated.layoutGroups);
assert.deepEqual(resolved.updated.include, edit.updated.include);
assert.deepEqual(resolved.updated.excludeRules, edit.updated.excludeRules);
console.log('KM6 replay passed', {
  before: edit.updated.records,
  merged: resolved.updated.records,
  heads: heads.length,
  groups: Object.keys(resolved.updated.layoutGroups).length,
});
