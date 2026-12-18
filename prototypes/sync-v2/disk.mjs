// Synthetic transport only. Each reader is a new Node process without the writer's state.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { engines, encode, use, digest, bytes } from './wire.mjs';
import { fixture, recovery } from './fixture.mjs';

const out = fileURLToPath(new URL('../../.local/phase4/', import.meta.url));
const file = fileURLToPath(import.meta.url);
function load(dir) {
  return readdirSync(dir)
    .sort()
    .reverse()
    .map((name) => {
      const [id, body, hash] = name.split('.');
      return { key: id + '.' + body, hash, data: new Uint8Array(readFileSync(join(dir, name))) };
    });
}
async function reader(dir, name) {
  const updates = load(dir);
  const factory = engines[name];
  if (updates.length === 4) {
    assert.throws(() => use(factory, updates, (p) => p.read()), /corrupt-file/);
    return 'corrupt-file';
  }
  assert.equal(updates.length, 6);
  const expanded = await fixture(120, true);
  return use(factory, updates, (p) => {
    const records = p.read();
    assert.equal(records.length, 5);
    const replay = expanded.plan(records);
    assert.equal(replay.kind, 'candidate', replay.reason);
    assert.deepEqual(replay.selectedScope.contract.scope.include, ['Example/**', 'Projects/**']);
    assert.equal(replay.graphBasis.files.length, 120);
    const repair = records.find((r) => r.id.endsWith('04'));
    const retry = p.put(repair);
    assert.equal(retry.hash, updates.find((u) => u.key === retry.key).hash);
    const groups = replay.proposal.groups;
    assert.equal(Object.keys(groups).length, 9);
    return coordinates(groups);
  });
}
function coordinates(groups) {
  return digest(
    bytes(
      Object.fromEntries(
        Object.entries(groups).map(([k, g]) => [k, g.points.map((p) => [p.x, p.y])]),
      ),
    ),
  );
}
function fresh(dir, name) {
  const run = spawnSync(process.execPath, [file, '--reader', dir, name], {
    encoding: 'utf8',
    timeout: 90000,
  });
  assert.equal(run.status, 0, run.stderr || String(run.error));
  return run.stdout.trim();
}
if (process.argv[2] === '--reader') {
  console.log(await reader(process.argv[3], process.argv[4]));
} else {
  mkdirSync(out, { recursive: true });
  const root = mkdtempSync(join(out, 'replay-'));
  const { records, source } = recovery(
    await fixture(),
    await fixture(114, true),
    await fixture(120, true),
  );
  const expected = coordinates(source.groups);
  for (const [name, factory] of Object.entries(engines)) {
    const dir = join(root, name);
    mkdirSync(dir);
    const updates = encode(factory, records);
    function save(i, kind = 'full') {
      const { key, hash, data } = updates[i];
      writeFileSync(
        join(dir, key + '.' + hash + '.' + kind),
        kind === 'full' && i === 3 ? data.slice(0, -1) : data,
        { flag: 'wx' },
      );
    }
    for (const i of [0, 1, 2, 3]) save(i);
    assert.equal(fresh(dir, name), 'corrupt-file');
    // Model provider completing the partial file, then delivering a duplicate.
    const repair = updates[3];
    writeFileSync(join(dir, repair.key + '.' + repair.hash + '.full'), repair.data.slice(-1), {
      flag: 'a',
    });
    save(4);
    save(3, 'duplicate');
    const before = load(dir);
    assert.equal(fresh(dir, name), expected);
    assert.deepEqual(load(dir), before);
    console.log(
      name,
      'corruption rejected; restored 120 notes and 9 groups in a fresh process, no new writes',
    );
  }
}
