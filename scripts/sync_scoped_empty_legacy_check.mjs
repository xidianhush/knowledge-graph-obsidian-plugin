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

const {legacyScopeManifest,checkLegacyScopeOrigin}=await import('../src/sync/scoped-migration.mjs');
const legacy={id:'1'.repeat(32),value:'original'},origin=await legacyScopeManifest({records:[legacy]});
assert.equal((await checkLegacyScopeOrigin(origin,{records:[]})).kind,'waiting');
assert.equal((await checkLegacyScopeOrigin(origin,{records:[{...legacy,value:'changed'}]})).kind,'blocked');
assert.equal((await checkLegacyScopeOrigin(origin,{records:[legacy,{id:'2'.repeat(32),value:'new'}]})).kind,'blocked');
assert.equal((await checkLegacyScopeOrigin(origin,{records:[legacy]})).kind,'compatible');
const pc=await device({include:['**']},false);
try{
 await pc.host.startEasySync();let draft=structuredClone(pc.active());draft.pipeline.config.exclude_rules=[{kind:'folder',path:'Synthetic'}];
 const hidden=await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline});assert.equal(hidden.kind,'saved');assert.equal(pc.graph().nodes.length,0);assert.equal(pc.host.scopeState().accepted.graphBasis.files.length,0);
 draft=structuredClone(pc.active());draft.pipeline.config.exclude_rules=[];assert.equal((await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline})).kind,'saved');assert.equal(pc.graph().nodes.filter(n=>n.kind==='note').length,2);
 const before=structuredClone(pc.host.scopeState().accepted),missing=files.pop();draft=structuredClone(pc.active());draft.pipeline.config.exclude_rules=[{kind:'folder',path:'Future'}];
 const held=await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline});assert.equal(held.kind,'held');assert.equal(held.reason,'waiting-note');assert.deepEqual(pc.host.scopeState().accepted,before);
 files.push(missing);const restored=await pc.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline});assert.equal(restored.kind,'saved');
 const result={status:'passed',sc30:{missingWaits:true,changedBlocks:true,newBlocks:true,restoredSourceContinues:true},sc24:{intentionalAllHiddenAccepted:true,allHiddenRecoverable:true,missingNoteNotTreatedAsIntentionalEmpty:true,missingNoteCompletionContinues:true},nativeTested:false};await fs.writeFile(out+'/empty-legacy-host.json',JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify(result));
}finally{await pc.close();await transport.close();}
