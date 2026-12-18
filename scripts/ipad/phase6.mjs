// Only synthetic data produced by sync_repair_native_check.py --phase6.
// Device authorization and confirmation of a fresh local vault are separate.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../.local/phase6/', import.meta.url));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const runtime = '.obsidian/plugins/knowledge-graph-smoke/';
const expected = {
  'main.js': 'ec38126c10280a1333f755df5791fd1a6eadea93a3a694e1ca3d4e2768bf147a',
  'manifest.json': 'b715f736a1b48a400aad6a0d98a48a5003da8849cb1957d09da1df113c3adad1',
  'styles.css': '666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26',
};
const shared = 'Knowledge Map Sync/';
export async function source(run) {
  assert.match(run, /^native-ec38126c-[a-z0-9_-]{8}$/);
  const dir = path.join(root, run);
  const vault = path.join(dir, 'Phase6');
  const regular = async (p) => assert.ok(!(await lstat(p)).isSymbolicLink());
  await regular(dir);
  await regular(vault);
  const result = JSON.parse(await readFile(path.join(dir, 'result.json'), 'utf8'));
  assert.ok(result.passed && result.after === 5 && result.sha256 === expected['main.js']);
  const entries = new Map();
  async function add(name) {
    let p = vault;
    for (const part of name.split('/')) {
      p = path.join(p, part);
      await regular(p);
    }
    assert.ok((await lstat(p)).isFile());
    const data = await readFile(p);
    entries.set(name, data);
    return data;
  }
  let headings = 0;
  for (let i = 0; i < 120; i++) {
    const folder =
      i < 114 ? 'Example/F' + (i % 4) + '/S' + (Math.floor(i / 4) % 5) : 'Projects/Extra';
    const data = await add(folder + '/' + i + '.md');
    headings += (data.toString().match(/^#+ /gm) || []).length;
  }
  assert.equal(headings, 3330);
  const ids = new Set();
  let bootstrap = 0,
    scoped = 0,
    expanded = 0;
  async function visit(name) {
    for (const ent of await readdir(path.join(vault, name), { withFileTypes: true })) {
      assert.ok(!ent.isSymbolicLink());
      const file = name + ent.name;
      if (ent.isDirectory()) {
        await visit(file + '/');
        continue;
      }
      const match =
        /^Knowledge Map Sync\/(bootstrap-v1|scoped-v1)\/([a-f0-9]{32})\/(?:ops\/)?(?:([a-f0-9]{32})\.)?([a-f0-9]{64})\.[a-f0-9]{32}\.json$/.exec(
          file,
        );
      assert.ok(match);
      const data = await add(file);
      const record = JSON.parse(data);
      assert.equal(sha(data), match[4]);
      assert.equal(record.vault, match[2]);
      ids.add(record.vault);
      if (match[1] === 'bootstrap-v1') {
        assert.equal(record.kind, 'default-layout');
        bootstrap++;
      } else {
        scoped++;
        assert.equal(record.id, match[3]);
        if (record.kind === 'scope' && record.graphBasis.files.length === 120) {
          assert.equal(Object.keys(record.checkpoint.groups).length, 9);
          assert.deepEqual(record.contract.scope.include, ['Example/**', 'Projects/**']);
          expanded++;
        }
      }
    }
  }
  await regular(path.join(vault, shared));
  await visit(shared);
  assert.deepEqual([ids.size, bootstrap, scoped, expanded], [1, 1, 5, 1]);
  for (const [name, digest] of Object.entries(expected))
    assert.equal(sha(await add(runtime + name)), digest);
  const fingerprint = sha(JSON.stringify([...entries].map(([p, b]) => [p, sha(b)]).sort()));
  return { entries, fingerprint };
}
const roots = ['/', '/Documents/', '/Vaults/', '/Documents/Vaults/'].map(
  (prefix) => prefix + 'KM Phase 6',
);
export async function locate(afc) {
  const found = [];
  for (const p of roots) if ((await afc.exists(p)) && (await afc.isdir(p))) found.push(p);
  if (found.length !== 1) throw Error('expected one exact KM Phase 6 root');
  return found[0];
}
export async function prepare(afc, run, approvedFingerprint) {
  const { entries, fingerprint } = await source(run);
  assert.equal(approvedFingerprint, fingerprint);
  const target = await locate(afc);
  const list = await afc.listdir(target);
  if (
    !list.includes('.obsidian') ||
    list.some((n) => !['.obsidian', '.trash', '.DS_Store'].includes(n))
  )
    throw Error('not a fresh empty Obsidian vault');
  if (await afc.exists(target + '/' + runtime.slice(0, -1))) throw Error('plugin already exists');
  const plugins = target + '/.obsidian/community-plugins.json';
  if (await afc.exists(plugins)) {
    const enabled = JSON.parse(await afc.getFileContents(plugins));
    if (!Array.isArray(enabled) || enabled.length) throw Error('unexpected enabled plugins');
  }
  const dirs = new Set();
  let written = 0;
  for (const [name, bytes] of entries) {
    let parent = target;
    for (const part of name.split('/').slice(0, -1)) {
      parent += '/' + part;
      if (dirs.has(parent)) continue;
      if (!(await afc.exists(parent))) await afc.mkdir(parent);
      if (!(await afc.isdir(parent))) throw Error('expected directory');
      dirs.add(parent);
    }
    const p = target + '/' + name;
    if (await afc.exists(p)) throw Error('target exists');
    await afc.setFileContents(p, bytes);
    if (sha(await afc.getFileContents(p)) !== sha(bytes)) throw Error('readback mismatch');
    written++;
  }
  if (await afc.exists(target + '/' + runtime + 'data.json')) throw Error('plugin state appeared');
  return { written, verified: written, fingerprint };
}

export async function collect(afc, run, expectedFingerprint) {
  const { entries, fingerprint } = await source(run);
  assert.equal(fingerprint, expectedFingerprint);
  const { replayFixture } = await import('./replay-fixture.mjs');
  const { verifyJoinReport } = await import('./scenario-core.mjs');
  const { isDeepStrictEqual: eq } = await import('node:util');
  const p = await locate(afc);
  const files = Object.fromEntries([...entries].filter(([name]) => !name.startsWith(runtime)));
  const original = await replayFixture(files, 5);
  const folder = Object.keys(files)
    .find((k) => k.includes('/scoped-v1/'))
    .split('/')
    .slice(0, -1)
    .join('/');
  for (const [name, data] of Object.entries(files)) {
    if (!data.equals(await afc.getFileContents(p + '/' + name))) throw Error('original changed');
  }
  const names = (await afc.listdir(p))
    .filter((n) => /^Knowledge-Map-Sync-Report-\d+-[0-9a-f]{16}\.json$/.test(n))
    .sort();
  assert.ok(names.length >= 3);
  const reports = [];
  for (const name of names) {
    const r = JSON.parse(await afc.getFileContents(p + '/' + name));
    assert.equal(r.mobile, true);
    reports.push(r);
  }
  for (const [i, r] of reports.slice(0, 2).entries()) {
    verifyJoinReport(r, original, {
      after: i ? reports[0].timestamp : '1970-01-01T00:00:00Z',
      freshAtLoad: i === 0,
      expectedRecords: 5,
    });
  }
  const extra = [];
  for (const name of await afc.listdir(p + '/' + folder)) {
    const file = folder + '/' + name;
    if (Object.hasOwn(files, file)) continue;
    const match = /^([a-f0-9]{32})\.([a-f0-9]{64})\.[a-f0-9]{32}\.json$/.exec(name);
    assert.ok(match && extra.length < 10);
    const bytes = await afc.getFileContents(p + '/' + file);
    assert.equal(sha(bytes), match[2]);
    const op = JSON.parse(bytes);
    assert.ok(
      op.kind === 'layout' &&
        op.intent === 'user' &&
        op.id === match[1] &&
        op.vault === folder.split('/')[2],
    );
    extra.push(file);
    files[file] = bytes;
  }
  assert.ok(extra.length);
  const updated = await replayFixture(files, 5 + extra.length);
  const r = reports.at(-1);
  assert.ok(Date.parse(r.timestamp) > Date.parse(reports[1].timestamp));
  assert.ok(
    r.status === 'ready' &&
      !r.faulted &&
      !r.pending &&
      !r.error &&
      !r.layoutDraft &&
      !r.scope.pending &&
      !r.scope.localDraft &&
      !r.view.busy,
  );
  assert.equal(r.scope.accepted.records, updated.records);
  assert.equal(r.scope.accepted.fingerprint, updated.scopeFingerprint);
  assert.ok(
    eq(r.accepted.snapshot.groups, updated.layoutGroups) && eq(r.view.groups, updated.layoutGroups),
  );
  const changed = [
    ...new Set([...Object.keys(original.layoutGroups), ...Object.keys(updated.layoutGroups)]),
  ].filter((k) => !eq(original.layoutGroups[k], updated.layoutGroups[k]));
  assert.ok(changed.length);
  const ops = Object.fromEntries(
    Object.entries(files)
      .filter(([n]) => n.startsWith(shared))
      .map(([n, b]) => [n, b.toString('base64')]),
  );
  return { ops, extra, original, updated, changed, reportCount: names.length };
}
