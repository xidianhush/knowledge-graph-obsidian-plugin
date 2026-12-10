import assert from 'node:assert/strict';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel} from '../dist/graph-core.mjs';
import {buildGraph} from '../dist/pipeline.mjs';
import {fixture,layout} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
const files=['A','B'].map(n=>({path:'Synthetic/'+n+'.md',text:'# First\nBody\n# Second\nBody\n'}));
const old=await layout(-20),newer=await layout(20),checks=[];
const createLegacyHost=process.env.KM_LEGACY_HOST?(await import(process.env.KM_LEGACY_HOST)).createUnifiedSyncHost:createUnifiedSyncHost;
async function setup(sharedTransport=null){
 const transport=sharedTransport??await fixture(),app=testLocalApp(),backends=new Map(),locks=testLockManager();
 let source={...validateTestSettings({settings:{language:'en'},pipeline:{config:{include:['Synthetic/**']}}}),layoutOverrides:structuredClone(old)},active=structuredClone(source),host;
 const graph=cfg=>buildGraph({files,config:cfg}),model=cfg=>{const p=graph(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async contract=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=graph(cfg);return {missingKnownFiles:[],payload,createModel:()=>model(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const options={app,pluginId:'upgrade-101-test',adapter:transport.adapter,locks,readSource:async()=>structuredClone(source),saveUnjoined:async value=>{source=structuredClone(value);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>model(active.pipeline.config)}),getEpoch:()=>0,onData:async value=>{active=structuredClone(value);}};
 return {app,backends,transport,options,source:()=>structuredClone(source),setSource:value=>{source=structuredClone(value);},async open(scoped){host=await (scoped?createUnifiedSyncHost:createLegacyHost)({...options,...(scoped?{scopeSupport:{fresh:false,prepareScope}}:{})});await host.effective();return host;},async close(){await host?.close();if(!sharedTransport)await transport.close();}};
}
async function seeded(){const f=await setup(),host=await f.open(false);await host.startEasySync();await host.saveLayout(newer);await host.settled();assert.deepEqual(host.state().session.accepted.snapshot.groups,newer.groups);assert.deepEqual(f.source().layoutOverrides.groups,old.groups,'Legacy joined saving leaves data.json as the archived source');await host.close();return f;}
// Regression: scoped migration must use the durable accepted geometry, never
// the old source file that the legacy joined session stopped updating.
for(const variant of ['valid archive','missing archived identity','stale archived identity count']){
const f=await seeded(),source=f.source();
if(variant==='missing archived identity')source.layoutOverrides.structures={};
if(variant==='stale archived identity count')for(const r of Object.values(source.layoutOverrides.groups))if(r.structure)r.structure=r.structure.replace(/:\d+$/,':999');
f.setSource(source);
let h=await f.open(true);await h.graphReady();await h.settled();
assert.deepEqual(h.store.snapshot().groups,newer.groups,'Upgrade must project durable accepted layout rather than stale data.json');
assert.deepEqual(f.source(),source,'Migration must preserve the archived source bytes');
assert.ok(h.scopeState().accepted,'Legacy migration produces scoped acceptance');
assert.deepEqual(h.scopeState().accepted.snapshot.groups,newer.groups);
for(let i=0;i<3;i++)await h.graphReady();
assert.deepEqual(h.store.snapshot().groups,newer.groups);
await h.close();h=await f.open(true);await h.graphReady();
assert.deepEqual(h.store.snapshot().groups,newer.groups,'Cold reopen must retain the same positions');
await f.close();checks.push(variant+': durable geometry survives migration and reopen');
}
// A disabled upgraded session still projects its verified saved layout, without
// publishing a migration or discarding a newer offline draft.
for(const draft of [false,true]){
 const f=await seeded();let h=await f.open(false);await h.disable();
 if(draft)await h.saveLayout(old);
 await h.close();h=await f.open(true);await h.graphReady();
 assert.deepEqual(h.store.snapshot().groups,(draft?old:newer).groups);
 assert.equal(h.scopeState().accepted,null,'Disabled upgrade cannot publish scoped history');
 assert.equal(!!h.state().session.localState.layoutDraft,draft);
 await f.close();checks.push('disabled upgrade preserves '+(draft?'unpublished draft':'accepted layout'));
}
// An old client writing its own protocol after migration must stop automatic
// scoped acceptance; it cannot overwrite the recovered PC layout silently.
{
 const pc=await seeded(),mobile=await setup(pc.transport),oldClient=await mobile.open(false);
 await oldClient.startEasySync();
 if(!oldClient.state().session.initialized){const preview=await oldClient.previewJoin();assert.equal(preview.kind,'join-preview');assert.equal((await oldClient.confirmJoin(preview.token,'shared')).kind,'joined');}
 await oldClient.graphReady();
 let h=await pc.open(true);await h.graphReady();const before=structuredClone(h.scopeState().accepted);
 await oldClient.saveLayout(old);await oldClient.settled();
 assert.deepEqual(oldClient.state().session.accepted.snapshot.groups,old.groups);
 const result=await h.receive();
 assert.equal(result.kind,'held');assert.equal(result.reason,'scope-legacy-new-work');
 assert.deepEqual(h.scopeState().accepted,before);assert.deepEqual(h.store.snapshot().groups,newer.groups);
 await h.close();h=await pc.open(true);await h.graphReady();
 assert.deepEqual(h.scopeState().accepted,before);
 assert.deepEqual(h.store.snapshot().groups,newer.groups,'Cold reopen during old-client hold must still display accepted geometry');
 await mobile.close();await pc.close();checks.push('old-client late work is retained and blocks scoped adoption without overwriting geometry');
}
console.log(JSON.stringify({passed:checks}));
