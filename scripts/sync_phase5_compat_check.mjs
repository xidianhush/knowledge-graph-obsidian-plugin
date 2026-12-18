// Historical readers require local Git objects and tar. No installed plugin or real vault.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fixture, recovery, id } from '../prototypes/sync-v2/fixture.mjs';
import { testMemoryStore } from './sync-host-test-helpers.mjs';

import { evaluate } from '../prototypes/sync-v2/basis-rollback.mjs';

const root = new URL('../', import.meta.url);
async function reader(commit) {
  let base = root;
  if (commit) {
    const parent = new URL('.local/phase5/', root);
    mkdirSync(parent, { recursive: true });
    const dir = mkdtempSync(fileURLToPath(parent) + commit.slice(0, 7) + '-');
    const input = execFileSync('git', ['archive', '--format=tar', commit, 'src/sync'], {
      cwd: root,
    });
    execFileSync('tar', ['-xf', '-', '-C', dir], { input });
    base = pathToFileURL(dir + '/');
  }
  const load = (name) => import(new URL('src/sync/' + name + '.mjs', base));
  return {
    ...(await load('scoped-transport')),
    ...(await load('scoped-session')),
    ...(await load('scoped-history')),
    ...(await load('scoped-wire')),
    ...(await load('persistence-prototype')),
  };
}
const release = await reader('7745fbf321c597f8b6838b39de9273382519ae96');
const baseline = await reader('550809ab8c061161045adf68cfcd167ba3c3367c');
const current = await reader();
const old = await fixture(),
  renamed = await fixture(114, true),
  expanded = await fixture(120, true);
const { records } = recovery(old, renamed, expanded);
const vault = old.root.vault,
  installation = 'b'.repeat(32);
const fork = [
  ...old.history(0),
  old.layout(3, [2], [old.change(4, 0.2)]),
  old.layout(4, [2], [old.change(4, 0.4)]),
];
for (const api of [release, baseline, current]) {
  for (const [rows, f, kind] of [
    [records.slice(0, 3), old, 'candidate'],
    [records.slice(0, 4), renamed, 'candidate'],
    [records, expanded, 'candidate'],
    [fork, old, 'layout-review'],
  ]) {
    const checked = rows.map((r) => api.validateScopedRecord(r, { vault }));
    const plan = api.planScopedHistory(checked, {
      vault,
      localGraphBasis: f.basis,
      createModelForScope: f.model,
    });
    assert.equal(plan.kind, kind);
    assert.deepEqual(plan.proposal, f.plan(rows).proposal);
    if (kind === 'layout-review')
      assert.deepEqual(plan.layoutPlan.decisions, f.plan(rows).layoutPlan.decisions);
  }
}
// Mixed-version writers share the actual filename and canonical JSON contract.
const transportFiles = new Map();
const adapter = {
  stat: async (p) =>
    transportFiles.has(p)
      ? { type: 'file', size: transportFiles.get(p).byteLength }
      : p.endsWith('.json')
        ? null
        : { type: 'folder' },
  list: async () => ({ files: [...transportFiles.keys()], folders: [] }),
  readBinary: async (p) => transportFiles.get(p),
  writeBinary: async (p, b) => {
    assert.ok(!transportFiles.has(p));
    transportFiles.set(p, b);
  },
};
const writers = [release, baseline, current].map((api) => api.createScopedHistory(adapter, vault));
for (const [i, r] of records.entries()) {
  assert.equal((await writers[i < 3 ? 0 : 2].writeRecord(r)).kind, 'written');
  for (const history of writers) {
    const scan = await history.scan();
    assert.deepEqual(scan.blockers, []);
    assert.deepEqual(scan.records, records.slice(0, i + 1));
  }
}
for (const history of writers) {
  assert.deepEqual(await history.writeRecord(records.at(-1)), { kind: 'written', existing: true });
}
assert.equal(transportFiles.size, 5);
for (const rows of [old.history(54), records])
  console.log('Basis experiment', evaluate(rows, [release, baseline, current]));

const privateStore = testMemoryStore(),
  sharedStore = testMemoryStore(),
  archive = new Map();
const options = { privateStore, sharedStore, vault, installation, createModel: old.model };
let sequence = 91;
async function connect(api, f, rows, init = false, store = privateStore, blobs = archive) {
  const journal = api.createDurableSyncSession({ ...options, privateStore: store });
  await journal.open();
  if (init)
    await journal.initialize({ localBaseline: old.root.checkpoint, source: 'explicit-empty' });
  const session = api.createScopedSession({
    vault,
    installation,
    nextId: () => id(sequence++),
    storage: {
      readState: () => journal.getScopedState(),
      saveState: (s) => journal.saveScopedState(s),
      putRecord: (r) => blobs.set(r.id, structuredClone(r)),
      getRecord: (k) => structuredClone(blobs.get(k)),
    },
    history:
      rows === records
        ? api.createScopedHistory(adapter, vault)
        : {
            scan: async () => ({
              records: structuredClone(rows),
              fingerprint: 'test-' + rows.length,
              blockers: [],
            }),
          },
    prepareScope: async () => ({ graphBasis: f.basis, createModel: f.model }),
  });
  await session.open();
  return {
    journal,
    session,
    async close() {
      await session.close();
      await journal.close();
    },
  };
}
const first = await connect(release, old, records.slice(0, 3), true);
assert.equal((await first.session.receive()).kind, 'accepted');
const prior = first.session.state();
await first.close();
const upgrade = await connect(current, old, records.slice(0, 3));
assert.deepEqual(upgrade.session.state(), prior);
assert.equal((await upgrade.session.receive()).kind, 'noop');
await upgrade.session.setScopeIntent(expanded.root.contract, null);
const draft = upgrade.session.state();
await upgrade.close();
// Fork the pre-apply image. Old readers may preserve an unknown draft
// field, but that does not prove that their settings UI can act on it.
const interrupted = testMemoryStore();
for (const [path, body] of privateStore.files) interrupted.files.set(path, body);
const interruptedArchive = structuredClone(archive);
const forkSession = (api) =>
  connect(api, old, records.slice(0, 3), false, interrupted, interruptedArchive);
const staging = await forkSession(current);
const target = old.plan([
  ...records.slice(0, 3),
  old.layout(7, [3], [old.change(4, 0.8)]),
]).proposal;
assert.equal((await staging.session.stageLayout(target)).kind, 'staged');
const pending = staging.session.state();
assert.ok(pending.pending && pending.scopeIntent);
assert.notEqual(pending.pending.id, pending.scopeIntent.id);
await staging.close();
for (const api of [baseline, release, current]) {
  const reopen = await forkSession(api);
  assert.deepEqual(reopen.session.state(), pending);
  assert.equal((await reopen.session.receive()).kind, 'held');
  assert.deepEqual(reopen.session.state(), pending);
  await reopen.close();
}
const resume = await connect(current, old, records.slice(0, 3));
assert.deepEqual(resume.session.state(), draft);
await resume.session.setScopeIntent(null, draft.scopeIntent.id);
await resume.close();
const apply = await connect(current, expanded, records);
const received = await apply.session.receive();
assert.equal(received.kind, 'accepted', received.reason);
const clean = apply.session.state();
assert.deepEqual(clean.accepted.snapshot, expanded.plan(records).proposal);
assert.deepEqual(clean.accepted.contract, expanded.root.contract);
// Even after a warm scan the accepted receipt cannot be replaced or
// silently shrunk when an immutable record disappears or is damaged.
assert.equal((await apply.session.receive()).kind, 'noop');
const [name, body] = transportFiles.entries().next().value;
transportFiles.delete(name);
assert.equal((await apply.session.receive()).reason, 'accepted-record-missing');
assert.deepEqual(apply.session.state(), clean);
const bad = body.slice(0);
new Uint8Array(bad)[1] ^= 1;
transportFiles.set(name, bad);
assert.equal((await apply.session.receive()).reason, 'scoped-input-blocked');
assert.deepEqual(apply.session.state(), clean);
transportFiles.set(name, body);
assert.equal((await apply.session.receive()).kind, 'noop');
assert.deepEqual(apply.session.state(), clean);
assert.equal(transportFiles.size, 5);
await apply.close();
for (const api of [baseline, release, current]) {
  const restored = await connect(api, expanded, records);
  assert.deepEqual(restored.session.state(), clean);
  assert.equal((await restored.session.receive()).kind, 'noop');
  await restored.close();
}
// Keep a detached, complete synthetic pre-compaction image, including
// records referenced by the private journal. Never roll back the live store.
const backup = testMemoryStore();
for (const [path, body] of privateStore.files) backup.files.set(path, body);
const backupArchive = structuredClone(archive);
const compact = await connect(current, expanded, records);
assert.ok((await compact.journal.compact()).eventsRemoved > 0);
await compact.close();
const copy = new Map(privateStore.files);
const downgraded = release.createDurableSyncSession(options);
await assert.rejects(downgraded.open(), /persistence-journal-gap/);
assert.deepEqual(privateStore.files, copy);
for (const api of [baseline, current]) {
  const restored = await connect(api, expanded, records);
  assert.deepEqual(restored.session.state(), clean);
  await restored.close();
}
const rollback = await connect(release, expanded, records, false, backup, backupArchive);
assert.deepEqual(rollback.session.state(), clean);
assert.equal((await rollback.session.receive()).kind, 'noop');
await rollback.close();
assert.deepEqual(privateStore.files, copy);
assert.equal(sharedStore.files.size, 0);
console.log(
  'Phase 5: three readers, repair, expansion, conflict, clean rollback and checkpoint checks passed.',
);
