import {createUnifiedSyncHost} from '../../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel} from '../../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../../dist/pipeline.mjs';
import {fixture} from '../sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from '../sync-host-test-helpers.mjs';
import {validateTestSettings} from '../sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../../src/sync/graph-basis.mjs';

// Independent memory backend: never writes the original shared folder or copies an identity.
export async function replayFixture(files,expectedRecords=22){
 if(!Number.isSafeInteger(expectedRecords)||expectedRecords<1)throw Error("Invalid expected record count");
 const transport=await fixture();
 const adapter=transport.adapter;
 for(const [name,bytes]of Object.entries(files)){if(!name.startsWith('Knowledge Map Sync/'))continue;let dir='';for(const part of name.split('/').slice(0,-1)){dir=dir?dir+'/'+part:part;if(!await adapter.stat(dir))await adapter.mkdir(dir);}await adapter.writeBinary(name,Uint8Array.from(bytes).buffer);}
 const notes=Object.entries(files).filter(([n])=>n.endsWith('.md')).map(([path,b])=>({path,text:b.toString('utf8')}));
 let raw=validateTestSettings({settings:{language:'en'},pipeline:{config:{include:['**']}}}),active=structuredClone(raw),epoch=0;
 const graph=cfg=>buildGraph({files:notes,config:cfg});const model=cfg=>{const g=graph(cfg);return createLayoutModel(g.nodes,g.meta.layout_root_radius);};
 const backends=new Map();
 const host=await createUnifiedSyncHost({app:testLocalApp(),pluginId:'knowledge-graph-smoke',adapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>model(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh:true,prepareScope:async(contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=graph(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(p=>!payload.nodes.some(n=>n.kind==='note'&&n.path===p)),payload,createModel:()=>model(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};}}});
 try{await host.startEasySync();await host.settled();const d=await host.diagnostics();if(d.status!=='ready'||d.scope?.accepted?.records!==expectedRecords||!d.accepted?.snapshot?.groups)throw Error('Original history memory replay did not adopt completely');return {scopeFingerprint:d.scope.accepted.fingerprint,records:expectedRecords,layoutGroups:d.accepted.snapshot.groups,include:active.pipeline.config.include,excludeRules:active.pipeline.config.exclude_rules,replayStatus:d.status};}
 finally{await host.close();await transport.close();}
}
