import assert from 'node:assert/strict';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../dist/pipeline.mjs';
import {fixture} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
const transport=await fixture();
// The fixture adapter cannot list its own root; track writes instead.
const written=new Set();
const countingAdapter={...transport.adapter,writeBinary:async(p,b)=>{written.add(p);return transport.adapter.writeBinary(p,b);}};
const files=['A','B'].map(n=>({path:'Synthetic/'+n+'.md',text:'# First\nBody\n# Second\n'}));
async function device(config,fresh,language='en',sharedAdapter=countingAdapter){
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
const openHost=()=>createUnifiedSyncHost({app,pluginId:'scoped-startup-layout-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:(initial,write)=>createLayoutStore(initial&&typeof initial==='object'&&initial.groups?{...initial,revision:Number.isSafeInteger(initial.revision)?initial.revision:0}:initial,write),validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope},checkpoint:async()=>{}});
 let host=await openHost();
 return {get host(){return host},async reopen(){await host.close();host=await openHost();await host.resumeEasySync();},active:()=>active,raw:()=>raw,graph:()=>g(active.pipeline.config),model:()=>freshModel(active.pipeline.config),async close(){await host.close();}};
}
// Counts every shared file so a mount that silently publishes again is visible.
const sharedFiles=async()=>[...written].filter(p=>p.startsWith('Knowledge Map Sync'));

const pc=await device({include:['Synthetic/A.md']},false);await pc.host.startEasySync();
const graph=pc.graph(),m=createLayoutModel(graph.nodes,graph.meta.layout_root_radius),editor=createLayoutEditor(graph.nodes,graph.meta.layout_root_radius),node=graph.nodes.find(n=>n.kind==='heading'&&n.title==='Second');
editor.begin(node.id);editor.move(node.x+1,node.y+1);editor.commit();const group=m.groupKey(node.id);let edit;await createLayoutStore(pc.host.store.snapshot(),async v=>{edit=v;}).command({},'edit',group,m.capture(group));
await pc.host.saveLayout(edit);await pc.host.settled();
const mobile=await device({include:['**']},true);await mobile.host.startEasySync();
const accepted=mobile.host.scopeState().accepted;
assert.ok(accepted&&accepted.snapshot,'a fresh join must accept a layout snapshot');
// P0-A: a stale persisted store is replaced by the accepted snapshot before mount.
const stale=structuredClone(mobile.host.store.snapshot());
const staleGroup=m.groupKey(node.id);stale.groups[staleGroup]=m.capture(group);stale.structures[node.note]=m.capture(group).identity;
let guard=mobile.host.store.reserveExternal(x=>x);guard.apply(stale);guard.release();
const mounted=await mobile.host.prepareLocalGraph({createModel:mobile.model,isCurrent:()=>true,epoch:0});
assert.equal(mounted.kind,'held');assert.equal(mounted.reason,'already-joined');
assert.deepEqual(mobile.host.store.snapshot().groups,accepted.snapshot.groups,'cold mount seeds the accepted layout instead of the stale one');
// P0-B: the first wake repairs the stale accepted basis once; later cold mounts are no-ops.
files[0].text+='\n# Third\n';
mobile.host.notifyGraphChange({event:'modify',path:files[0].path,folder:false});
const before=await sharedFiles();const first=await mobile.host.graphReady();const afterFirst=await sharedFiles();
assert.ok(['accepted','accepted-deferred'].includes(first.kind),JSON.stringify(first).slice(0,300));
assert.equal(afterFirst.length,before.length+1,'the structural repair publishes exactly one shared layout operation');
assert.equal(mobile.host.state().attention,null);
const second=await mobile.host.graphReady();const afterSecond=await sharedFiles();
assert.equal(second.kind,'noop',JSON.stringify(second).slice(0,300));
assert.equal(afterSecond.length,afterFirst.length,'a second cold mount must not publish again');
assert.equal(mobile.host.state().attention,null);
await mobile.reopen();
const third=await mobile.host.graphReady();const afterThird=await sharedFiles();
assert.equal(third.kind,'noop',JSON.stringify(third).slice(0,300));
assert.equal(afterThird.length,afterFirst.length,'reopening the same pin publishes nothing');
await mobile.close();await pc.close();await transport.close();
console.log('Cold mount seeds the accepted layout and a pinned graph publishes structural repairs at most once.');




