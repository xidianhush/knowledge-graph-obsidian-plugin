import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../dist/pipeline.mjs';
import {fixture} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
export async function refreshDevice({transport:shared=null,files:sharedFiles=null}={}){
 const transport=shared??await fixture(),sharedAdapter=transport.adapter,files=sharedFiles??['A','B'].map(n=>({path:'Synthetic/'+n+'.md',text:'# First\nBody\n# Second\n'})),config={include:['**']},fresh=true,language='en';
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0,hook=async()=>{},graphCurrent=true,hidden=false;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);await hook('test:scope-prepared');return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const openHost=()=>createUnifiedSyncHost({app,pluginId:'scoped-host-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>graphCurrent,hidden,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope},checkpoint:async step=>hook(step)});let host=await openHost();
 return {get host(){return host},async reopen(){await host.close();host=await openHost();},transport,files,hook:fn=>{hook=fn;},invalidate:()=>epoch++,current:v=>{graphCurrent=v;},hide:v=>{hidden=v;},change(text,path='Synthetic/A.md'){files.find(f=>f.path===path).text=text;host.notifyGraphChange({event:'modify',path,folder:false});epoch++;},setSource:v=>raw=structuredClone(v),active:()=>active,raw:()=>raw,graph:()=>g(active.pipeline.config),model:()=>freshModel(active.pipeline.config),async close(){await host.close();if(!shared)await transport.close();}};
}


