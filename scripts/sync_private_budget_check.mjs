import assert from 'node:assert/strict';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel} from '../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../dist/pipeline.mjs';
import {fixture} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';

const transport=await fixture(),files=['A','B'].map(n=>({path:'Synthetic/'+n+'.md',text:'# First\nBody\n# Second\n'}));
const TIGHT={softBytes:1,hardBytes:1000000,softFiles:1,hardFiles:8192,softEvents:1,hardEvents:4096};

// A soft private-storage limit must pause shared publishing only. Local saves
// (UI preferences, non-shared settings, layout) keep working so the user can
// export a recovery backup; contract-changing saves return an explainable hold.
async function device(config,fresh,language='en',sharedAdapter=transport.adapter){
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0,limits=null;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const openHost=()=>createUnifiedSyncHost({app,pluginId:'scoped-host-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope},budgetLimits:limits??undefined,checkpoint:async()=>{}});let host=await openHost();
 return {get host(){return host},setLimits:value=>{limits=value;},async reopen(){await host.close();host=await openHost();await host.resumeEasySync();},active:()=>active,raw:()=>raw,async close(){await host.close();}};
}

const host=await device({include:['**']},false);
await host.host.startEasySync();
assert.equal(host.host.state().status,'ready');
assert.equal(host.host.state().attention,null);

for(let i=0;i<10;i++)await host.host.saveUi('noticePosition',i%2?'top':'bottom');
host.setLimits({softEvents:8});
await host.reopen();
assert.equal(host.host.state().status,'paused');
await host.host.saveUi('noticePosition','top');
const compact=await host.host.compactPrivateCache();
assert.equal(compact.kind,'compacted');
assert.ok(compact.after.events<8);
assert.equal(host.host.state().attention,null);
assert.equal(host.host.state().status,'ready');
await host.host.saveUi('noticePosition','bottom');
assert.equal(host.active().ui.noticePosition,'bottom');
assert.equal(host.host.state().saveError,null);
assert.equal(host.host.state().attention,null);
host.setLimits(TIGHT);
await host.reopen();
const state=host.host.state();
assert.equal(state.status,'paused','a private-store soft limit must pause the lifecycle');
assert.equal(state.attention?.kind,'capacity','the banner must name the real cause, not a damaged shared file');
assert.equal(state.attention?.reason,'private-storage-budget');
assert.equal(state.saveError,null,'the status must not present the pause as an unsaved error');

await host.host.compactPrivateCache();
assert.equal(host.host.state().status,'paused','compaction must not lift a continuing capacity hold');
const ui=await host.host.saveUi('noticePosition','bottom');
assert.equal(ui.kind,'saved-local','local UI saves must keep working while publishing is paused');
assert.equal(host.raw().ui.noticePosition,'bottom');

const localOnly=structuredClone(host.active());
localOnly.settings.language='zh';
const localSettings=await host.host.saveSettings({settings:localOnly.settings,pipeline:localOnly.pipeline});
assert.equal(localSettings.kind,'saved-local','non-shared settings must save locally while publishing is paused');
assert.equal(host.raw().settings.language,'zh');

const changed=structuredClone(host.active());
changed.pipeline.config.include=['Synthetic/A.md'];
let contractSave;
try{contractSave=await host.host.saveSettings({settings:changed.settings,pipeline:changed.pipeline});}
catch(error){assert.fail('a paused budget must return an explainable hold instead of throwing: '+error.message);}
assert.equal(contractSave.kind,'held');
assert.equal(contractSave.reason,'private-storage-budget');
assert.deepEqual(host.active().pipeline.config.include,['**'],'a contract change must not be written while shared publishing is paused');
assert.equal(host.host.state().attention?.kind,'capacity');

const received=await host.host.receive();
assert.equal(received.kind,'held','shared publishing stays blocked while the private store is over its soft limit');
assert.ok(['private-storage-budget','paused','publication-review-required','layout-busy','scope-publication-unavailable'].includes(received.reason),String(received.reason));
assert.equal(host.host.state().saveError,null);
await host.close();
await transport.close();

console.log('Private-store soft limits pause shared publishing only; local saves and the capacity banner keep working.');
