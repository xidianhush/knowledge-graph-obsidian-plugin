import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {createUnifiedSyncHost} from '../../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel} from '../../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../../dist/pipeline.mjs';
import {fixture} from '../sync-auto-publish-test-helpers.mjs';
import {testLockManager,testMemoryStore} from '../sync-host-test-helpers.mjs';
import {validateTestSettings} from '../sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../../src/sync/graph-basis.mjs';
import {decodeFixture} from './scenario-core.mjs';
import {inventoryDigest,ORIGINAL_INVENTORY_DIGEST,isOriginalBlocker} from './recovery.mjs';

// Hypothesis experiment only: production entry/host/policy, synthetic storage and graph APIs.
// Fault injection never establishes that the corresponding event happened on the iPad.
const root=fileURLToPath(new URL('../../',import.meta.url)),argv=process.argv.slice(2);
assert(argv.length===6&&argv[0]==='--fixture'&&argv[2]==='--reference'&&argv[4]==='--out','Usage: --fixture .local/... --reference .local/...json --out .local/NEW-DIR');
const local=p=>{const q=path.resolve(root,p);assert(q.startsWith(path.join(root,'.local')+path.sep),'Only ignored local input/output');return q;};
const fixtureDir=local(argv[1]),referenceFile=local(argv[3]),out=local(argv[5]);
const json=async p=>JSON.parse(await fs.readFile(p,'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');
const manifest=await json(path.join(fixtureDir,'manifest.json')),files=decodeFixture(await json(path.join(fixtureDir,'payload.json')),manifest),reference=await json(referenceFile);
assert.equal(inventoryDigest(manifest.hashes),ORIGINAL_INVENTORY_DIGEST);
assert(isOriginalBlocker(reference),'Reference must be the preserved original diagnostic failure');
const entryFile='src/sync/obsidian-unified-entry.js',entry=await fs.readFile(path.join(root,entryFile),'utf8');
assert.equal(sha(entry),reference.build.footerSha256,'Entry must match original diagnostic runtime');
for(const row of reference.build.modules)assert.equal(sha(await fs.readFile(path.join(root,row.file))),row.sha256,'Runtime module changed: '+row.file);
await fs.mkdir(out); // Refuse to overwrite previous evidence.
const pluginId='knowledge-graph-smoke',preKey=pluginId+':scope-pre-origin-v1',originKey=pluginId+':scope-origin-v1';
const notes=Object.entries(files).filter(([n])=>n.endsWith('.md')).map(([p,b])=>({path:p,text:b.toString('utf8')}));
const sharedHashes=Object.fromEntries(Object.entries(manifest.hashes).filter(([p])=>p.startsWith('Knowledge Map Sync/')));
function signature(r){return {status:r.status,faulted:r.faulted,error:r.error,recoveryReason:r.recoveryReason,saveError:r.saveError,pending:r.pending,pendingSave:r.pendingSave,layoutDraft:r.layoutDraft,scope:r.scope?{accepted:r.scope.accepted,localDraft:r.scope.localDraft,pending:r.scope.pending,joinEvidence:r.scope.joinEvidence}:null,outcome:r.outcome};}
const referenceSignature=signature(reference),rows=[];
async function runCase(name,scenario){
 const transport=await fixture(),entries=new Map(),events=[],backends=new Map();let raw=null,active=validateTestSettings({}),host=null,epoch=0,dropPre=false,throwPre=false;
 for(const [p,b]of Object.entries(files)){if(!p.startsWith('Knowledge Map Sync/'))continue;let d='';for(const part of p.split('/').slice(0,-1)){d=d?d+'/'+part:part;if(!await transport.adapter.stat(d))await transport.adapter.mkdir(d);}await transport.adapter.writeBinary(p,Uint8Array.from(b).buffer);}
 const trace=event=>events.push({n:events.length+1,...event});
 const app={loadLocalStorage:k=>entries.has(k)?structuredClone(entries.get(k)):null,saveLocalStorage(k,v){if(k===preKey&&(dropPre||throwPre)){trace({event:'pre-write',result:throwPre?'throws':'silently-dropped'});if(throwPre)throw Error('injected-storage-unavailable');return;}entries.set(k,structuredClone(v));trace({event:k===preKey?'pre-write':k===originKey?'sealed-origin-write':'other-local-write',result:'visible-in-memory'});}};
 app.vault={adapter:transport.adapter};
 const graph=cfg=>buildGraph({files:notes,config:cfg}),model=cfg=>{const g=graph(cfg);return createLayoutModel(g.nodes,g.meta.layout_root_radius);};
 async function entryFresh(){
  // Execute the actual initial-load entry until the host boundary, avoiding a duplicated freshness formula.
  let captured;const stop=Error('entry-boundary-observed'),module={exports:{}};
  class Base {async loadData(){return structuredClone(raw);}}
  const loader=file=>file==='knowledge-map-host'?{BasePlugin:Base}:file==='src/sync/obsidian-unified-host.mjs'?{createUnifiedSyncHost:async options=>{captured=options;throw stop;}}:{};
  vm.runInNewContext(entry,{module,require:()=>({}),loadProbeModule:loader,console,structuredClone,crypto,Uint8Array,TextEncoder,TextDecoder,PROBE_BUILD:{}},{filename:entryFile});
  const plugin=new module.exports();plugin.app=app;plugin.manifest={id:pluginId};
  try{await plugin.onload();assert.fail('Missing entry boundary');}catch(e){if(e!==stop)throw e;}
  assert(captured);return captured.scopeSupport.fresh;
 }
 async function load(){
  assert.equal(host,null);const fresh=await entryFresh();trace({event:'entry-input',dataPresent:raw!==null,prePresent:entries.has(preKey),sealedOriginPresent:entries.has(originKey),fresh});
  active=validateTestSettings(raw??{});
  host=await createUnifiedSyncHost({app,pluginId,adapter:transport.adapter,locks:testLockManager(),readSource:async()=>structuredClone(raw??{}),saveUnjoined:async v=>{raw=structuredClone(v);active=validateTestSettings(v);trace({event:'data-write',kind:'ui-or-settings',prePresent:entries.has(preKey)});},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{const key=app.loadLocalStorage(pluginId+':sync-v2:device')?.installation+':'+vault;if(!backends.has(key))backends.set(key,testMemoryStore());return backends.get(key);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>model(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=validateTestSettings(v);},scopeSupport:{fresh,prepareScope:async(contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=graph(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(p=>!payload.nodes.some(n=>n.kind==='note'&&n.path===p)),payload,createModel:()=>model(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};}}});
  trace({event:'host-loaded',prePresent:entries.has(preKey),dataPresent:raw!==null});
 }
 async function close(){if(host){await host.close();host=null;trace({event:'host-closed'});}}
 async function ui(){await host.saveUi('syncOnboarding','shown');assert(raw?.ui?.syncOnboarding==='shown');assert.equal(entries.has(pluginId+':sync-connections-v1'),false,'UI does not mint sync consent');}
 async function join(){await host.startEasySync();await host.settled();await host.graphReady();await host.settled();return host.diagnostics();}
 const ctx={load,close,ui,join,entries,setRaw:v=>{raw=structuredClone(v);active=validateTestSettings(v??{});},drop:v=>dropPre=v,throwWrite:v=>throwPre=v,host:()=>host,trace};
 try{
  const expected=await scenario(ctx),report=host?await host.diagnostics():null;
  const actual=report?{adopted:report.scope?.accepted?.records===22,blocked:isOriginalBlocker(report),matchesOldSignature:isDeepStrictEqual(signature(report),referenceSignature)}:{adopted:false,blocked:false,matchesOldSignature:false};
  for(const [k,v]of Object.entries(expected))assert.equal(actual[k],v,name+': '+k);
  if(actual.matchesOldSignature){
   const review=await host.previewScope();assert.equal(review.kind,'review');assert.equal(review.options.length,2);
   const localOption=review.options.find(o=>o.id==='local'),sharedOption=review.options.find(o=>o.id!=='local');
   assert(localOption.graphBasis.files.some(f=>f.path==='Synthetic/B.md'),'Local option retains B');
   assert(!sharedOption.graphBasis.files.some(f=>f.path==='Synthetic/B.md'),'Shared option excludes B');
   assert.equal(sharedOption.graphBasis.files.length,2);
   const oracle=await json(path.join(fixtureDir,'expected.json'));assert.deepEqual(sharedOption.snapshot.groups,oracle.layoutGroups);
   host.discardScope(review.token);assert.deepEqual(signature(await host.diagnostics()),signature(report),'Read-only review must not accept or edit anything');
   actual.reviewOptionsVerified=2;
  }
  if(actual.adopted){const oracle=await json(path.join(fixtureDir,'expected.json'));assert.equal(report.scope.accepted.fingerprint,oracle.scopeFingerprint);assert.deepEqual(report.accepted.snapshot.groups,oracle.layoutGroups);assert.deepEqual(report.view.groups,oracle.layoutGroups);}
  const seen={};async function visit(p){const list=await transport.adapter.list(p);for(const q of list.files)seen[q]=sha(new Uint8Array(await transport.adapter.readBinary(q)));for(const q of list.folders)await visit(q);}await visit('Knowledge Map Sync');assert.equal(inventoryDigest(seen),inventoryDigest(sharedHashes),'Experiment must not publish or change original shared inputs');
  await fs.writeFile(path.join(out,name+'.json'),JSON.stringify({name,expected,actual,events,signature:report?signature(report):null,scopeFlags:report?.scope?.joinEvidence},null,2)+'\n');rows.push({name,...actual,events:events.length});console.log(JSON.stringify({case:name,...actual}));
 }catch(error){await fs.writeFile(path.join(out,name+'-ERROR.txt'),String(error.stack||error));throw error;}
 finally{await close();await transport.close();}
}
const good={adopted:true,blocked:false,matchesOldSignature:false},old={adopted:false,blocked:true,matchesOldSignature:true};
await runCase('fresh-direct',async c=>{await c.load();await c.ui();await c.join();return good;});
await runCase('normal-pre-sync-reload',async c=>{await c.load();await c.ui();await c.close();await c.load();await c.join();return good;});
await runCase('preexisting-empty-config',async c=>{c.setRaw({});await c.load();await c.join();return old;});
await runCase('preexisting-ui-config',async c=>{c.setRaw({ui:{syncOnboarding:'shown'}});await c.load();await c.join();return old;});
await runCase('silent-pre-write-then-reload',async c=>{c.drop(true);await c.load();assert.equal(c.entries.has(preKey),false);await c.ui();await c.close();c.drop(false);await c.load();await c.join();return old;});
await runCase('silent-pre-write-without-reload',async c=>{c.drop(true);await c.load();await c.ui();c.drop(false);await assert.rejects(c.join,/scope-origin-pre-changed/);return {adopted:false,blocked:false,matchesOldSignature:false};});
await runCase('pre-marker-loss-before-consent',async c=>{await c.load();await c.ui();await c.close();c.entries.delete(preKey);c.trace({event:'injected-pre-marker-loss'});await c.load();await c.join();return old;});
await runCase('malformed-pre-before-consent',async c=>{await c.load();await c.ui();await c.close();c.entries.set(preKey,'malformed');c.trace({event:'injected-malformed-pre'});await c.load();await c.join();return old;});
await runCase('throwing-pre-write',async c=>{c.throwWrite(true);await assert.rejects(c.load,/injected-storage-unavailable/);return {adopted:false,blocked:false,matchesOldSignature:false};});
await runCase('sealed-origin-loss-before-adoption',async c=>{await c.load();await c.ui();await c.host().resumeEasySync();await c.close();c.entries.delete(originKey);c.trace({event:'injected-sealed-origin-loss'});await c.load();await c.join();return {adopted:false,blocked:true,matchesOldSignature:false};});
await runCase('sealed-origin-loss-after-adoption',async c=>{await c.load();await c.ui();await c.join();await c.close();c.entries.delete(originKey);c.trace({event:'injected-sealed-origin-loss'});await c.load();await c.join();return {adopted:true,blocked:false,matchesOldSignature:false};});
await runCase('pre-loss-after-adoption',async c=>{await c.load();await c.ui();await c.join();await c.close();c.entries.delete(preKey);c.trace({event:'injected-pre-marker-loss'});await c.load();await c.join();return good;});
await runCase('scope-edit-protected',async c=>{await c.load();const v=validateTestSettings({pipeline:{config:{include:['Synthetic/B.md']}}});await c.host().saveSettings(v);await c.close();await c.load();await c.join();return {adopted:false,blocked:false,matchesOldSignature:false};});
await fs.writeFile(path.join(out,'SUMMARY.json'),JSON.stringify({status:'passed',cases:rows.length,canonicalDigest:ORIGINAL_INVENTORY_DIGEST,matchedRuntimeModules:reference.build.modules.length,entryHash:sha(entry),rows,limitations:['Synthetic host APIs, not physical iPad storage behavior','Matching old bounded diagnostics is not proof of the original triggering event','No production source, origin repair, legacy vault, daily notes or cloud changes']},null,2)+'\n');
console.log(JSON.stringify({status:'passed',cases:rows.length,output:path.relative(root,out)}));
