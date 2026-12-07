// Storage faults are injected only at the host API boundary; provenance and
// unified-host behavior below use production implementations.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPreScopeOrigin} from '../src/sync/scope-origin.mjs';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {classifyLocalScopeWork} from '../src/sync/scope-join-policy.mjs';
import {createLayoutStore} from '../dist/graph-core.mjs';
import {fixture,model} from './sync-auto-publish-test-helpers.mjs';
import {testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';

const pluginId='pre-write-check',key=pluginId+':scope-pre-origin-v1',installation='a'.repeat(32);
const pristine={version:1,scopeEdited:false,layoutEdited:false,restored:false,uncertain:false};
const mismatch='{"version":1,"fresh":false,"boundInstallation":null,"provenance":{"version":1,"scopeEdited":false,"layoutEdited":false,"restored":false,"uncertain":true}}';
function storage(){
 const entries=new Map(),readError=Error('injected-read-unavailable'),writeError=Error('injected-write-unavailable');let mode='normal',wrote=false,writes=0;
 const app={loadLocalStorage(k){if(k===key&&wrote&&mode==='read-throw')throw readError;return entries.get(k)??null;},saveLocalStorage(k,v){if(k===key){writes++;wrote=true;if(mode==='write-throw')throw writeError;if(mode==='throw-null')throw null;if(mode==='throw-zero')throw 0;if(mode==='drop')return;if(mode==='mismatch'){entries.set(k,mismatch);return;}}entries.set(k,v);}};
 return {app,entries,readError,writeError,writes:()=>writes,mode(v){mode=v;wrote=false;}};
}
const open=(s,fresh=true)=>createPreScopeOrigin({app:s.app,pluginId,fresh});

for(const mode of ['drop','mismatch','read-throw','write-throw'])test('Initial '+mode+' never returns an unverified fresh origin',()=>{
 const s=storage();s.mode(mode);
 assert.throws(()=>open(s),mode==='read-throw'?e=>e===s.readError:mode==='write-throw'?e=>e===s.writeError:/^Error: scope-origin-pre-write$/);
 assert.equal(s.writes(),1,'No automatic retry');
});

for(const action of ['mark','bind'])for(const mode of ['drop','mismatch','read-throw','write-throw'])test(action+' '+mode+' fails closed for the rest of the instance',()=>{
 const s=storage(),origin=open(s);s.mode(mode);
 const apply=()=>action==='mark'?origin.mark('scopeEdited'):origin.bind(installation);
 let failure;try{apply();}catch(e){failure=e;}
 assert.ok(failure,'Unconfirmed update must not report success');
 if(mode==='read-throw')assert.equal(failure,s.readError);else if(mode==='write-throw')assert.equal(failure,s.writeError);else assert.equal(failure.message,'scope-origin-pre-write');
 s.mode('normal');const writes=s.writes();
 assert.throws(()=>origin.state(),e=>e===failure,'Old pristine state cannot authorize later adoption');
 assert.throws(()=>origin.mark('layoutEdited'),e=>e===failure);
 assert.throws(()=>origin.bind(installation),e=>e===failure);
 assert.equal(s.writes(),writes,'Storage recovery does not silently retry a failed instance');
});

test('Verified initial/mark/bind writes survive reload and retain every provenance flag',()=>{
 const s=storage(),origin=open(s);assert.equal(origin.state().fresh,true);
 assert.deepEqual(origin.state().provenance,pristine);
 origin.mark('scopeEdited');origin.mark('layoutEdited');origin.bind(installation);
 const reloaded=open(s,false);assert.equal(reloaded.state().fresh,true);
 assert.equal(reloaded.state().boundInstallation,installation);
 assert.deepEqual(reloaded.state().provenance,{...pristine,scopeEdited:true,layoutEdited:true});
 const view=reloaded.state();view.provenance.scopeEdited=false;
 assert.equal(reloaded.state().provenance.scopeEdited,true,'Caller cannot mutate trusted state');
});

test('Unknown and malformed evidence stay unknown without rewriting or fresh promotion',()=>{
 for(const raw of [null,'malformed',JSON.stringify({version:1,fresh:true,provenance:{version:1}})]){
  const s=storage();if(raw!==null)s.entries.set(key,raw);
  const origin=open(s,raw!==null);assert.equal(origin.state().fresh,false);assert.equal(origin.state().provenance.uncertain,true);
  assert.equal(s.writes(),0);assert.equal(s.entries.get(key)??null,raw);
  assert.deepEqual(classifyLocalScopeWork({...origin.state(),installation,healthy:true}),{kind:'unknown',reasons:['origin-unverified']});
 }
});

test('A concurrent origin replacement is not overwritten by mark or bind',()=>{
 const s=storage(),origin=open(s);s.entries.set(key,mismatch);const before=s.writes();
 assert.throws(()=>origin.mark('scopeEdited'),/scope-origin-pre-changed/);
 assert.throws(()=>origin.bind(installation),/scope-origin-pre-changed/);
 assert.equal(s.entries.get(key),mismatch);assert.equal(s.writes(),before);
});

async function hostFixture(){
 const transport=await fixture(),s=storage(),backends=new Map();let raw={},writes=0,host=null;
 const options={app:s.app,pluginId,adapter:transport.adapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{writes++;raw=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:model}),getEpoch:()=>0,scopeSupport:{fresh:true,prepareScope:async()=>{throw Error('unexpected-shared-scope');}}};
 return {s,raw:()=>structuredClone(raw),writes:()=>writes,async load(fresh=true){options.scopeSupport.fresh=fresh;host=await createUnifiedSyncHost(options);return host;},async unload(){await host?.close();host=null;},async close(){await host?.close();await transport.close();}};
}

test('Real host rejects dropped initial origin before UI persistence or sync consent',async()=>{
 const f=await hostFixture();try{f.s.mode('drop');await assert.rejects(()=>f.load(),/scope-origin-pre-write/);
  assert.equal(f.writes(),0);assert.deepEqual(f.raw(),{});
  assert.equal(f.s.entries.has(pluginId+':easy-sync-v1'),false);assert.equal(f.s.entries.has(pluginId+':sync-connections-v1'),false);
 }finally{await f.close();}
});

for(const operation of ['settings','layout'])test('Real host '+operation+' save cannot pass an unconfirmed edit marker',async()=>{
 const f=await hostFixture();try{const host=await f.load(),before=f.raw();f.s.mode('drop');
  const desired=validateTestSettings({pipeline:{config:{include:['Synthetic/B.md']}}});
  const save=()=>operation==='settings'?host.saveSettings(desired):host.saveLayout({schemaVersion:3,revision:0,groups:{},structures:{}});
  await assert.rejects(save,/scope-origin-pre-write/);
  assert.equal(f.writes(),0);assert.deepEqual(f.raw(),before);assert.equal(host.state().saveError,'scope-origin-pre-write');
  f.s.mode('normal');for(let n=0;n<2;n++)await assert.rejects(()=>host.startEasySync(),/scope-origin-pre-write/);
  assert.equal(host.easySyncState().authorization.authorized,false);
  assert.equal(f.s.entries.has(pluginId+':easy-sync-v1'),false,'Repeated start must not persist consent');
  assert.equal(host.scopeState(),null,'No scoped history may be accepted after failed provenance');
 }finally{await f.close();}
});

for(const [mode,value]of [['throw-null',null],['throw-zero',0]])test('A falsy '+mode+' exception still revokes the instance',()=>{
 const s=storage(),origin=open(s);s.mode(mode);
 assert.throws(()=>origin.mark('scopeEdited'),e=>e===value);
 s.mode('normal');const before=s.writes();
 for(const fn of [()=>origin.state(),()=>origin.mark('layoutEdited'),()=>origin.bind(installation)])assert.throws(fn,e=>e===value);
 assert.equal(s.writes(),before);
});

test('Rejected bind cannot publish authority on repeated start or save local work',async()=>{
 const f=await hostFixture();try{const host=await f.load();f.s.mode('drop');
  await assert.rejects(()=>host.startEasySync(),/scope-origin-pre-write/);
  f.s.mode('normal');
  await assert.rejects(()=>host.startEasySync(),/scope-origin-pre-write/);
  assert.equal(host.easySyncState().authorization.authorized,false);
  assert.equal(f.s.entries.has(pluginId+':easy-sync-v1'),false);
  for(const save of [()=>host.saveUi('syncOnboarding','shown'),()=>host.saveSettings(validateTestSettings({pipeline:{config:{include:['Synthetic/B.md']}}})),()=>host.saveLayout({schemaVersion:3,revision:0,groups:{},structures:{}})])await assert.rejects(save,/scope-origin-pre-write/);
  assert.equal(f.writes(),0);assert.deepEqual(f.raw(),{});assert.equal(host.scopeState(),null);
 }finally{await f.close();}
});

test('Diagnostics remain available after rejected provenance without exporting a trusted origin',async()=>{
 const f=await hostFixture();try{const host=await f.load();f.s.mode('drop');
  await assert.rejects(()=>host.saveSettings(validateTestSettings({pipeline:{config:{include:['Synthetic/B.md']}}})),/scope-origin-pre-write/);
  const report=await host.diagnostics();assert.equal(report.saveError,'scope-origin-pre-write');assert.equal(report.scope,null);
  f.s.mode('normal');await assert.rejects(()=>host.startEasySync(),/scope-origin-pre-write/);
  const failed=await host.diagnostics();assert.equal(failed.error,'scope-origin-pre-write');assert.equal(failed.scope,null);
 }finally{await f.close();}
});

test('Real host healthy UI-only save/reload retains pristine origin without granting sync consent',async()=>{
 const f=await hostFixture();try{let host=await f.load();await host.saveUi('syncOnboarding','shown');
  assert.equal(f.raw().ui.syncOnboarding,'shown');assert.equal(f.s.entries.has(pluginId+':easy-sync-v1'),false);
  await f.unload();host=await f.load(false);const report=await host.diagnostics();
  assert.equal(report.scope,null);assert.equal(open(f.s,false).state().fresh,true);assert.deepEqual(open(f.s,false).state().provenance,pristine);
 }finally{await f.close();}
});
