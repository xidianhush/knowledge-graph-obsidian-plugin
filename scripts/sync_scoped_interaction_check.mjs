// Synthetic production-host boundary checks; no device, notes or credentials.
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
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const host=await createUnifiedSyncHost({app,pluginId:'scoped-host-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope}});
 return {host,setSource:v=>raw=structuredClone(v),active:()=>active,raw:()=>raw,graph:()=>g(active.pipeline.config),model:()=>freshModel(active.pipeline.config),async close(){await host.close();}};
}

import fs from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {isDeepStrictEqual as equal} from 'node:util';
const out=await fs.mkdtemp(join(tmpdir(),'km-scoped-boundary-'));
const pc=await device({include:['**']},false),mobile=await device({include:['**']},true);
try{
 await pc.host.startEasySync();await mobile.host.startEasySync();
 const original=structuredClone(mobile.host.scopeState().accepted),view=structuredClone(mobile.host.store.snapshot());
 mobile.host.setScopeEditing(true);
 let draft=structuredClone(pc.active());draft.pipeline.config.include=['Synthetic/A.md'];assert.equal((await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline})).kind,'saved');
 const editing=await mobile.host.receive();assert.equal(editing.kind,'held');assert.equal(editing.reason,'local-settings-editing');
 assert.deepEqual(mobile.host.scopeState().accepted,original);assert.deepEqual(mobile.host.store.snapshot(),view);
 mobile.host.setScopeEditing(false);await mobile.host.receive();assert.deepEqual(mobile.active().pipeline.config.include,['Synthetic/A.md']);
 const owner={};assert.ok(mobile.host.store.acquire(owner));const beforeLocked=structuredClone(mobile.host.scopeState().accepted);
 draft=structuredClone(pc.active());draft.pipeline.config.include=['**'];assert.equal((await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline})).kind,'saved');
 const locked=await mobile.host.receive();assert.equal(locked.kind,'held');assert.equal(locked.reason,'layout-busy');assert.deepEqual(mobile.host.scopeState().accepted,beforeLocked);mobile.host.store.release(owner);await mobile.host.receive();
 assert.deepEqual(mobile.active().pipeline.config.include,['**']);
 const g=mobile.graph(),m=createLayoutModel(g.nodes,g.meta.layout_root_radius),e=createLayoutEditor(g.nodes,g.meta.layout_root_radius),n=g.nodes.find(n=>n.kind==='heading'&&n.path==='Synthetic/A.md'&&n.title==='Second');
 assert.ok(mobile.host.store.acquire(owner));e.begin(n.id);e.move(n.x+45,n.y+20);e.commit();await mobile.host.store.command(owner,'edit',m.groupKey(n.id),m.capture(m.groupKey(n.id)));mobile.host.store.release(owner);await mobile.host.settled();await mobile.host.resumePublication();await mobile.host.settled();
 assert.equal(mobile.host.store.state().canUndo,true);
 const saved=structuredClone(mobile.host.store.snapshot());assert.ok(Object.keys(saved.groups).length);
 await mobile.host.store.command(owner,'undo');await mobile.host.settled();assert.equal(mobile.host.store.state().canRedo,true);await mobile.host.store.command(owner,'redo');await mobile.host.settled();assert.deepEqual(mobile.host.store.snapshot().groups,saved.groups);
 await mobile.host.resumePublication();await mobile.host.settled();await pc.host.receive();
 const old=structuredClone(mobile.host.scopeState().accepted);
 draft=structuredClone(pc.active());draft.pipeline.config.include=['Synthetic/B.md'];assert.equal((await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline})).kind,'saved');await mobile.host.receive();
 assert.deepEqual(mobile.active().pipeline.config.include,['Synthetic/B.md']);assert.equal(mobile.host.store.state().canUndo,false);assert.equal(mobile.host.store.state().canRedo,false);assert.deepEqual(mobile.host.store.snapshot().groups,{});
 const snapshot=structuredClone(mobile.host.store.snapshot());await mobile.host.store.command(owner,'undo');assert.deepEqual(mobile.host.store.snapshot(),snapshot);
 const backup={...testMemoryStore(),location:'SC32 Synthetic Recovery'},id='f'.repeat(32);assert.equal((await mobile.host.exportRecovery({destination:backup,id})).kind,'exported');
 const recovery=await mobile.host.previewScopeRestore({source:backup,id});assert.equal(recovery.kind,'review');const option=recovery.options.find(o=>!o.blocked&&equal(o.snapshot.groups,saved.groups));assert.ok(option,'prior scope geometry remains recoverable');
 const installation=mobile.host.state().installation,result=await mobile.host.confirmScopeRestore(recovery.token,option.id);assert.equal(result.kind,'restored-local');assert.equal(mobile.host.state().installation,installation);await mobile.host.graphReady();assert.deepEqual(mobile.host.store.snapshot().groups,saved.groups);
 const report={status:'passed',sc25:{editingHeld:editing.reason,layoutLockHeld:locked.reason,acceptedAndViewPreserved:true,resumedAfterRelease:true},sc31sc32:{sameScopeUndoRedo:true,crossScopeUndoRedoCleared:true,oldUndoCannotApply:true,pairedOriginalLayoutRecoverable:true,restoredAsLocalDraft:true,identityUnchanged:true},nativeTested:false};await fs.writeFile(out+'/sc25-sc32-host.json',JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify(report));
}finally{await pc.close();await mobile.close();await transport.close();}
