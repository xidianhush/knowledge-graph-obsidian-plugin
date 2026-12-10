import assert from 'node:assert/strict';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../dist/pipeline.mjs';
import {fixture} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
const transport=await fixture(),files=['A','B'].map(n=>({path:'Synthetic/'+n+'.md',text:'# First\nBody\n# Second\n'}));
async function device(config,fresh,language='en',sharedAdapter=transport.adapter){
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0,interrupt=false;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const openHost=()=>createUnifiedSyncHost({app,pluginId:'scoped-host-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope},checkpoint:async step=>{if(interrupt&&step==='scoped:before-write'){interrupt=false;epoch++;}}});let host=await openHost();
 return {get host(){return host},async reopen(){await host.close();host=await openHost();await host.resumeEasySync();},interruptNextWrite:()=>{interrupt=true;},setSource:v=>raw=structuredClone(v),active:()=>active,raw:()=>raw,graph:()=>g(active.pipeline.config),model:()=>freshModel(active.pipeline.config),async close(){await host.close();}};
}

const pc=await device({include:['Synthetic/A.md']},false);await pc.host.startEasySync();
const graph=pc.graph(),m=createLayoutModel(graph.nodes,graph.meta.layout_root_radius),editor=createLayoutEditor(graph.nodes,graph.meta.layout_root_radius),node=graph.nodes.find(n=>n.kind==='heading'&&n.title==='Second');
editor.begin(node.id);editor.move(node.x+1,node.y+1);editor.commit();const group=m.groupKey(node.id);let edit;await createLayoutStore(pc.host.store.snapshot(),async v=>{edit=v;}).command({},'edit',group,m.capture(group));
await pc.host.saveLayout(edit);await pc.host.settled();
const mobile=await device({include:['**']},true);await mobile.host.startEasySync();
files[0].text+='\n# Third\n';mobile.host.notifyGraphChange({event:'modify',path:files[0].path,folder:false});mobile.interruptNextWrite();
await mobile.host.graphReady();await mobile.host.settled();
assert.ok(mobile.host.scopeState().pending,'interrupted structural write must leave a real durable pending layout');
assert.equal(mobile.host.scopeState().pending.record.kind,'layout');
assert.ok(!mobile.host.state().session.localState?.layoutDraft);
const before=structuredClone(mobile.host.scopeState().pending);await mobile.reopen();assert.deepEqual(mobile.host.scopeState().pending,before,'cold reopen retains exact pending operation');const desired=structuredClone(mobile.active());desired.pipeline.config.include=['**'];
let saved;try{saved=await mobile.host.saveSettings({settings:desired.settings,pipeline:desired.pipeline});}catch(e){assert.fail('range save must return held instead of throwing '+e.message);}
assert.equal(saved.kind,'held');assert.equal(saved.reason,'publication-review-required');
assert.deepEqual(mobile.host.scopeState().pending,before,'range save retains exact pending layout');assert.equal(mobile.host.state().status,'ready');

assert.equal(mobile.host.state().attention.action,'publish');
const localOnly=structuredClone(mobile.active());localOnly.settings.language='zh';await mobile.host.saveSettings({settings:localOnly.settings,pipeline:localOnly.pipeline});assert.deepEqual(mobile.host.scopeState().pending,before,'local preference save retains pending work');
const pcNext=structuredClone(pc.active());pcNext.pipeline.config.include=['**'];
await pc.host.saveSettings({settings:pcNext.settings,pipeline:pcNext.pipeline});
await mobile.host.receive();assert.equal(mobile.host.state().attention.action,'publish');
assert.deepEqual(mobile.host.scopeState().pending,before);
const review=await mobile.host.previewPublication();assert.equal(review.kind,'publication-review');
const publish=await mobile.host.confirmPublication(review.token);
assert.ok(['held','accepted','accepted-deferred'].includes(publish.kind));
const scopeReview=await mobile.host.previewScope();assert.equal(scopeReview.kind,'review');
const selected=scopeReview.options.find(o=>o.contract.scope.include.length===1&&o.contract.scope.include[0]==='**');assert.ok(selected);
const done=await mobile.host.confirmScope(scopeReview.token,selected.id);
assert.ok(['accepted','accepted-deferred'].includes(done.kind),JSON.stringify(done));
assert.equal(mobile.host.scopeState().pending,null);assert.deepEqual(mobile.active().pipeline.config.include,['**']);
assert.ok(mobile.host.scopeState().archivedPending.some(p=>p.id===before.id),'review must archive original pending work');
await mobile.reopen();assert.deepEqual(mobile.active().pipeline.config.include,['**']);assert.equal(mobile.host.scopeState().pending,null);
await pc.host.receive();pc.interruptNextWrite();const range=structuredClone(pc.active());range.pipeline.config.include=['Synthetic/B.md'];await pc.host.saveSettings({settings:range.settings,pipeline:range.pipeline});assert.equal(pc.host.scopeState().pending.record.kind,'scope');const scopePending=structuredClone(pc.host.scopeState().pending);range.pipeline.config.include=['Synthetic/A.md'];const blocked=await pc.host.saveSettings({settings:range.settings,pipeline:range.pipeline});assert.equal(blocked.reason,'scope-decision-pending');assert.deepEqual(pc.host.scopeState().pending,scopePending);
await mobile.close();await pc.close();await transport.close();

console.log('Pending structural layout survives range save without recovery.');
