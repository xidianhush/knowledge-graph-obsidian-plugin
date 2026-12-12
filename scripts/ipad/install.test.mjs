import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { installFreshRuntime } from './install.mjs';

const sha = b => createHash('sha256').update(b).digest('hex');
const root = '/Documents/KM Automation';
const plugin = root + '/.obsidian/plugins/knowledge-graph-smoke';
function fixture(vaultRoot=root) {
  const marker = Buffer.from('# KM_AUTOMATION_ONLY\nSynthetic fixture only.\n');
  const files = { 'main.js': Buffer.from('synthetic runtime'), 'manifest.json': Buffer.from(JSON.stringify({ id: 'knowledge-graph-smoke', version: '1.0.1', isDesktopOnly: false })), 'styles.css': Buffer.from('/* synthetic */') };
  const stored = new Map([[vaultRoot + '/KM_AUTOMATION_ONLY.md', marker]]), folders = new Set([vaultRoot, vaultRoot + '/.obsidian']);
  const writes = [];
  const afc = {
    exists: async p => folders.has(p) || stored.has(p), isdir: async p => folders.has(p),
    mkdir: async p => { writes.push(p); folders.add(p); },
    setFileContents: async (p,b) => { writes.push(p); stored.set(p, Buffer.from(b)); },
    getFileContents: async p => { if (!stored.has(p)) throw Error('missing'); return stored.get(p); }
  };
  const options = { vaultRoot, syntheticVaultConfirmed: true, markerSha256: sha(marker), files, expectedHashes: Object.fromEntries(Object.entries(files).map(([n,b]) => [n,sha(b)])) };
  return { afc, options, stored, folders, writes };
}
test('first install writes only three runtime files, reads each back, and creates no old data or identity', async () => {
  const f = fixture(), result = await installFreshRuntime(f.afc, f.options);
  assert.equal(result.installedHashesVerified, true);
  assert.deepEqual(result.hashes, f.options.expectedHashes);
  assert.deepEqual([...f.stored.keys()].sort(), [root + '/KM_AUTOMATION_ONLY.md', ...Object.keys(f.options.files).map(n => plugin + '/' + n)].sort());
});
test('daily or traversal paths and unconfirmed vaults are refused before writes', async () => {
  for (const changes of [{vaultRoot:'/Documents/Daily'}, {vaultRoot:root+'/../Daily'}, {syntheticVaultConfirmed:false}]) {
    const f=fixture(); Object.assign(f.options,changes);
    await assert.rejects(installFreshRuntime(f.afc,f.options), /synthetic vault/i); assert.equal(f.writes.length,0);
  }
});
test('existing plugin state and changed marker are preserved without writes', async () => {
  for (const kind of ['existing','marker']) {
    const f=fixture(); if(kind==='existing') f.folders.add(plugin); else f.stored.set(root+'/KM_AUTOMATION_ONLY.md',Buffer.from('changed'));
    await assert.rejects(installFreshRuntime(f.afc,f.options), kind==='existing'?/already exists/i:/marker/i); assert.equal(f.writes.length,0);
  }
});
test('extra data, desktop-only manifest and changed candidate bytes are refused before writes', async () => {
  for (const kind of ['extra','manifest','hash']) {
    const f=fixture();
    if(kind==='extra') f.options.files['data.json']=Buffer.from('{}');
    if(kind==='manifest') {f.options.files['manifest.json']=Buffer.from('{"id":"wrong","isDesktopOnly":true}'); f.options.expectedHashes['manifest.json']=sha(f.options.files['manifest.json']);}
    if(kind==='hash') f.options.files['main.js']=Buffer.from('changed');
    await assert.rejects(installFreshRuntime(f.afc,f.options), /runtime|manifest|hash/i); assert.equal(f.writes.length,0);
  }
});
test('corrupt device readback fails instead of certifying installed bytes', async () => {
  const f=fixture(), read=f.afc.getFileContents;
  f.afc.getFileContents=async p=>p.endsWith('/main.js')?Buffer.from('corrupt'):read(p);
  await assert.rejects(installFreshRuntime(f.afc,f.options), /readback/i);
  assert(f.writes.some(p=>p.endsWith('/main.js')));
});
test('pre-enabled plugin or unknown enabled-list state is refused without writes', async () => {
  for (const text of ['["knowledge-graph-smoke"]', '{broken', '{}', '[17]']) {
    const f=fixture(); f.stored.set(root+'/.obsidian/community-plugins.json', Buffer.from(text));
    await assert.rejects(installFreshRuntime(f.afc,f.options), /enabled|list/i); assert.equal(f.writes.length,0);
  }
});
test('explicit Fresh, Direct and Restart case vaults are allowed without widening to arbitrary names', async () => {
  for(const name of ['KM Automation Fresh','KM Automation Direct 1203','KM Automation Restart 1203']) {
    const f=fixture('/Documents/'+name);
    assert.equal((await installFreshRuntime(f.afc,f.options)).installedHashesVerified,true);
    assert(f.writes.every(p=>p.startsWith('/Documents/'+name+'/')));
  }
  const f=fixture('/Documents/KM Automation Daily');
  await assert.rejects(installFreshRuntime(f.afc,f.options),/synthetic vault/); assert.equal(f.writes.length,0);
});
