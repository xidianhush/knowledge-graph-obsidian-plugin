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
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0,interrupts=0;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const openHost=()=>createUnifiedSyncHost({app,pluginId:'scoped-host-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope},checkpoint:async step=>{if(interrupts>0&&step==='scoped:before-write'){interrupts--;epoch++;}}});let host=await openHost();
 return {get host(){return host},async reopen(){await host.close();host=await openHost();await host.resumeEasySync();},interruptNextWrite:()=>{interrupts=1;},interruptNextWrites:n=>{interrupts=n;},setSource:v=>raw=structuredClone(v),active:()=>active,raw:()=>raw,graph:()=>g(active.pipeline.config),model:()=>freshModel(active.pipeline.config),async close(){await host.close();}};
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
// A journaled structural layout record is derived reconciliation work: the same
// automatic continuation covers it as the pure scope intent, so the range save
// no longer pins an explicit publication review after the next receive.
const continued=await mobile.host.receive();
assert.ok(['accepted','accepted-deferred'].includes(continued.kind),JSON.stringify(continued).slice(0,200));
assert.equal(mobile.host.scopeState().pending,null,'a pure structural layout intent continues without review');
assert.equal(mobile.host.state().attention,null);
assert.ok(mobile.host.scopeState().archivedPending.some(p=>p.id===before.id),'the stale layout record is archived, never published');
const pcNext=structuredClone(pc.active());pcNext.pipeline.config.include=['**'];
await pc.host.saveSettings({settings:pcNext.settings,pipeline:pcNext.pipeline});
await mobile.host.receive();
const scopeReview=await mobile.host.previewScope();assert.equal(scopeReview.kind,'review');
const selected=scopeReview.options.find(o=>o.contract.scope.include.length===1&&o.contract.scope.include[0]==='**');assert.ok(selected);
const done=await mobile.host.confirmScope(scopeReview.token,selected.id);
assert.ok(['accepted','accepted-deferred'].includes(done.kind),JSON.stringify(done));
assert.equal(mobile.host.scopeState().pending,null);assert.deepEqual(mobile.active().pipeline.config.include,['**']);
assert.ok(mobile.host.scopeState().archivedPending.some(p=>p.id===before.id),'review must archive original pending work');
await mobile.reopen();assert.deepEqual(mobile.active().pipeline.config.include,['**']);assert.equal(mobile.host.scopeState().pending,null);
await pc.host.receive();
// The daily-vault dead end: a scope save whose publication loses a graph/write
// race used to leave `pending` and make every later Save return
// `scope-decision-pending`. A transient race heals in a fresh transaction, and
// a durable staged intent resumes when the contract is the same one; only a
// different decision still requires review. Run on a private transport so the
// cross-device history above cannot mask the scenario.
const race=await fixture();
const racer=await device({include:['Synthetic/A.md']},false,'en',race.adapter);await racer.host.startEasySync();await racer.host.settled();
racer.interruptNextWrite();const range=structuredClone(racer.active());range.pipeline.config.include=['Synthetic/B.md'];
const retried=await racer.host.saveSettings({settings:range.settings,pipeline:range.pipeline});
assert.ok(['saved','saved-local'].includes(retried.kind),'transient race must self-heal: '+JSON.stringify(retried).slice(0,200));
assert.equal(racer.host.scopeState().pending,null);await racer.host.settled();assert.deepEqual(racer.active().pipeline.config.include,['Synthetic/B.md']);
racer.interruptNextWrites(4);const stuckRange=structuredClone(racer.active());stuckRange.pipeline.config.include=['Synthetic/A.md'];
const stuck=await racer.host.saveSettings({settings:stuckRange.settings,pipeline:stuckRange.pipeline});
assert.equal(stuck.kind,'held','a persistent race must report held, not silently change the scope');assert.equal(stuck.reason,'scoped-view-changed');
assert.equal(racer.host.scopeState().pending.record.kind,'scope');
const scopePending=structuredClone(racer.host.scopeState().pending);const other=structuredClone(racer.active());other.pipeline.config.include=['**'];
const blocked=await racer.host.saveSettings({settings:other.settings,pipeline:other.pipeline});
assert.equal(blocked.reason,'scope-decision-pending');assert.deepEqual(racer.host.scopeState().pending,scopePending);
const healed=await racer.host.saveSettings({settings:stuckRange.settings,pipeline:stuckRange.pipeline});
assert.ok(['saved','saved-local'].includes(healed.kind),'same-contract retry must resume the staged intent: '+JSON.stringify(healed).slice(0,200));
assert.equal(racer.host.scopeState().pending,null);await racer.host.settled();assert.deepEqual(racer.active().pipeline.config.include,['Synthetic/A.md']);
await racer.close();await race.close();
await mobile.close();await pc.close();await transport.close();

console.log('Pending structural layout is retained across range saves and resumed by the next wake.');


// Explicit publication review can finish while the settings draft remains open.
const reviewDevice=await device({include:['Synthetic/A.md']},false,'en',(await fixture()).adapter);
await reviewDevice.host.startEasySync();reviewDevice.host.setScopeEditing(true);
const reviewGraph=reviewDevice.graph(),reviewModel=createLayoutModel(reviewGraph.nodes,reviewGraph.meta.layout_root_radius),reviewEditor=createLayoutEditor(reviewGraph.nodes,reviewGraph.meta.layout_root_radius),reviewNode=reviewGraph.nodes.find(n=>n.title==='Second');
reviewEditor.begin(reviewNode.id);reviewEditor.move(reviewNode.x+1,reviewNode.y+1);reviewEditor.commit();let reviewEdit;
await createLayoutStore(reviewDevice.host.store.snapshot(),async v=>{reviewEdit=v;}).command({},'edit',reviewModel.groupKey(reviewNode.id),reviewModel.capture(reviewModel.groupKey(reviewNode.id)));
await reviewDevice.host.saveLayout(reviewEdit);await reviewDevice.host.settled();
const desiredReview=structuredClone(reviewDevice.active());desiredReview.pipeline.config.include=['Synthetic/A.md','Projects/**'];
const blockedReview=await reviewDevice.host.saveSettings({settings:desiredReview.settings,pipeline:desiredReview.pipeline});
assert.equal(blockedReview.kind,'held');
const beforeReview=structuredClone(reviewDevice.host.scopeState());
const cancelledReview=await reviewDevice.host.previewPublication();reviewDevice.host.discardReview(cancelledReview.token);
assert.deepEqual(reviewDevice.host.scopeState(),beforeReview,'cancel never mutates shared scope or pending layout');
const publicationReview=await reviewDevice.host.previewPublication();assert.equal(publicationReview.kind,'publication-review');
const confirmedReview=await reviewDevice.host.confirmPublication(publicationReview.token);
assert.ok(['accepted','accepted-deferred','noop'].includes(confirmedReview.kind),JSON.stringify(confirmedReview));
assert.equal((await reviewDevice.host.saveSettings({settings:desiredReview.settings,pipeline:desiredReview.pipeline})).kind,'saved');
reviewDevice.host.setScopeEditing(false);await reviewDevice.reopen();
assert.deepEqual(reviewDevice.active().pipeline.config.include,['Synthetic/A.md','Projects/**'],'requested Projects scope survives reopen after review');
await reviewDevice.close();
console.log('Explicit review while editing followed by persistent scope save passed');
