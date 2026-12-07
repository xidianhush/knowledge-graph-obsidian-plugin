import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {deriveSyncStatus} from '../src/sync/obsidian-sync-settings.mjs';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore} from '../dist/graph-core.mjs';
import {layout,model,empty} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {createAttemptHistory} from '../src/sync/attempt-history-prototype.mjs';
import {createDefaultLayoutBootstrap,DEFAULT_LAYOUT_VAULT_ID} from '../src/sync/default-layout-bootstrap.mjs';
import {packSchema3Operation} from '../src/sync/wire-prototype.mjs';
import {cloneBoundedSyncJson} from '../src/sync/causal-prototype.mjs';
import {syncContentHash} from '../src/sync/persistence-prototype.mjs';
import {easySyncKey} from '../src/sync/easy-sync-setup.mjs';
import {describeEasySync} from '../src/sync/obsidian-easy-settings.mjs';
const checks=[],left=await layout(-20),right=await layout(20);
async function test(name,fn){await fn();checks.push(name);}
function memoryAdapter(){
 const memory=new Map(),folders=new Set();
 return {memory,folders,onChange:null,
  async stat(p){return memory.has(p)?{type:'file',size:memory.get(p).length}:folders.has(p)?{type:'folder',size:0}:null;},
  async list(p){const inScope=n=>n.startsWith(p+'/')&&!n.slice(p.length+1).includes('/');return {files:[...memory.keys()].filter(inScope),folders:[...folders].filter(inScope)};},
  async readBinary(p){return Uint8Array.from(memory.get(p)).buffer;},
  async mkdir(p){const parts=p.split('/');for(let i=1;i<=parts.length;i++){const path=parts.slice(0,i).join('/');if(!folders.has(path)){folders.add(path);this.onChange?.({event:'create',path,folder:true});}}},
  async writeBinary(p,bytes){const event=memory.has(p)?'modify':'create';memory.set(p,new Uint8Array(bytes));this.onChange?.({event,path:p,folder:false});}};
}
function copyShared(from,to){for(const [k,v] of from.memory)if(k.startsWith('Knowledge Map Sync'))to.memory.set(k,new Uint8Array(v));for(const f of from.folders)if(f.startsWith('Knowledge Map Sync'))to.folders.add(f);}
async function seedLayout(adapter,vault,snapshot,opId){
 const changes=Object.entries(snapshot.groups).map(([group,record])=>({group,value:{schemaVersion:3,record,structures:record.note?{[record.note]:snapshot.structures[record.note]}:{}}}));
 const operation=packSchema3Operation({vault,id:opId,parents:[],changes}),text=JSON.stringify(cloneBoundedSyncJson(operation)),history=createAttemptHistory(adapter,vault);
 const name=await history.allocate(operation.id,await syncContentHash(text),[]);await history.write(name,text);return operation;
}
async function setup({local=empty,adapter=memoryAdapter(),app=testLocalApp(),backends=new Map(),checkpoint=async()=>{}}={}){
 let source={settings:{language:'zh'},ui:{keep:'yes'},layoutOverrides:local},epoch=0,graph=true,hidden=false,hook=checkpoint;
 const options={app,pluginId:'easy-test',adapter,locks:testLockManager(),readSource:async()=>structuredClone(source),saveUnjoined:async d=>{source=structuredClone(d);},createStore:createLayoutStore,validateSettings:validateTestSettings,
  openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>graph?{isCurrent:()=>true,hidden,createModel:model}:null,getEpoch:()=>epoch,checkpoint:step=>hook(step)};
 const host=await createUnifiedSyncHost(options);
 return {host,app,adapter,backends,options,source:()=>source,setSource:v=>source=v,setLocal:v=>source={...source,layoutOverrides:v},bump:()=>++epoch,graph:v=>graph=v,hide:v=>hidden=v,hook:fn=>hook=fn,async close(){await host.close();}};
}
await test('Ordinary causal competition is visible in normal and advanced status',async()=>{
 const a=await setup(),b=await setup();
 try{
  await a.host.startEasySync();await b.host.startEasySync();
  await a.host.saveLayout(left);await b.host.saveLayout(right);await a.host.settled();await b.host.settled();
  copyShared(a.adapter,b.adapter);copyShared(b.adapter,a.adapter);
  const r=await a.host.receive();assert.equal(r.reason,'shared-candidate-blocked');
  assert.deepEqual(describeEasySync(a.host.easySyncState(),a.host.state()),{status:'conflict',action:'conflict'});
  assert.equal(deriveSyncStatus(a.host.state()).key,'conflict');
  const before=JSON.stringify([...a.adapter.memory]);const review=await a.host.previewConflict();assert.equal(review.choices.length,2);
  a.host.discardReview(review.token);assert.equal(JSON.stringify([...a.adapter.memory]),before);
  const fresh=await a.host.previewConflict();const result=await a.host.confirmConflict(fresh.token,fresh.choices[0].id);assert.ok(result.kind.startsWith('accepted'));
  assert.notEqual(describeEasySync(a.host.easySyncState(),a.host.state()).status,'conflict');
  copyShared(a.adapter,b.adapter);await b.host.receive();assert.deepEqual(a.host.state().session.accepted.snapshot,b.host.state().session.accepted.snapshot);
 }finally{await a.close();await b.close();}
});
await test('Input classification never offers damaged or incomplete history as a choice',async()=>{
 const {classifySyncPlan,deriveSyncAttention}=await import('../src/sync/sync-attention.mjs');
 const {planSchema3Transactions}=await import('../src/sync/layout-prototype.mjs');
 const adapter=memoryAdapter(),vault=DEFAULT_LAYOUT_VAULT_ID;await seedLayout(adapter,vault,left,'1'.repeat(32));
 const records=(await createAttemptHistory(adapter,vault).scan()).records;
 const plan=()=>planSchema3Transactions(records,{vault,baseline:empty,createModel:model});
 assert.equal(classifySyncPlan(plan(),{records,vault}),null);
 const missing=structuredClone(records);missing[0].parents=['f'.repeat(32)];
 const incomplete=planSchema3Transactions(missing,{vault,baseline:empty,createModel:model});
 assert.equal(classifySyncPlan(incomplete,{records:missing,vault}).kind,'waiting');
 const damaged=plan();damaged.index.issues.push({reason:'invalid'});assert.equal(classifySyncPlan(damaged,{records,vault}).kind,'damaged');
 const incompatible=plan();incompatible.decisions[0].status='incompatible';assert.equal(classifySyncPlan(incompatible,{records,vault}).kind,'notes');
 const state={status:'ready',session:{initialized:true},publication:{armed:true}};
 const conflict={kind:'conflict',reason:'shared-conflict-review-required',action:'conflict'};
 assert.equal(deriveSyncAttention(state,conflict).kind,'conflict');
 assert.equal(deriveSyncAttention({...state,saveError:'disk full'},conflict).kind,'unsaved');
 assert.equal(deriveSyncAttention({...state,session:{initialized:true,attemptConflict:{}}},conflict).kind,'damaged');
 assert.equal(deriveSyncAttention({...state,status:'disabled'},conflict),null);
 assert.equal(deriveSyncAttention({...state,session:{initialized:true,pending:{mode:'resolution'}}},conflict).kind,'conflictPending');
 assert.equal(deriveSyncAttention({...state,session:{initialized:true,pending:{mode:'resolution'},localState:{layoutDraft:{id:'new'}}}},conflict).action,'recover');
 assert.equal(deriveSyncAttention({...state,session:{initialized:true,localState:{layoutDraft:{id:'x'}}}},conflict).kind,'draftReview');
});
await test('Late local edits invalidate a conflict review without adding a resolution',async()=>{
 const a=await setup(),b=await setup();try{
  await a.host.startEasySync();await b.host.startEasySync();await a.host.saveLayout(left);await b.host.saveLayout(right);await a.host.settled();await b.host.settled();
  copyShared(a.adapter,b.adapter);copyShared(b.adapter,a.adapter);await a.host.receive();
  const review=await a.host.previewConflict(),before=a.host.state().session.accepted.operations.length;
  a.bump();const result=await a.host.confirmConflict(review.token,review.choices[0].id);
  assert.equal(result.kind,'held');assert.equal(a.host.state().session.accepted.operations.length,before);
 }finally{await a.close();await b.close();}
});
await test('Shared scan blockers replace success and stale conflict states',async()=>{
 for(const competing of [false,true])for(const blocker of ['unknown','bytes']){
  const a=await setup(),b=competing?await setup():null;try{
   await a.host.startEasySync();await a.host.saveLayout(left);await a.host.settled();
   if(b){await b.host.startEasySync();await b.host.saveLayout(right);await b.host.settled();copyShared(b.adapter,a.adapter);await a.host.receive();assert.equal(a.host.state().attention.kind,'conflict');}
   const directory=createAttemptHistory(a.adapter,a.host.state().selected.vault).directory;
   if(blocker==='unknown')await a.adapter.writeBinary(directory+'/foreign.txt',new TextEncoder().encode('foreign').buffer);
   else{const name=[...a.adapter.memory.keys()].find(n=>n.startsWith(directory+'/'));await a.adapter.writeBinary(name,new Uint8Array([1,2,3]).buffer);}
   await a.host.receive();assert.equal(a.host.state().attention?.kind,'damaged');assert.equal(describeEasySync(a.host.easySyncState(),a.host.state()).action,'recover');
  }finally{await a.close();await b?.close();}
 }
});

const {describeEasySync:describeEditingScope}=await import('../src/sync/obsidian-easy-settings.mjs');
assert.deepEqual(describeEditingScope({phase:'active'},{attention:{kind:'draftReview',reason:'local-settings-editing',action:'check'}}),{status:'editing',action:null});
assert.equal(describeEditingScope({phase:'active'},{attention:{kind:'draftReview',reason:'local-layout-review-required',action:'publish'}}).status,'draftReview');
assert.equal(describeEditingScope({phase:'active'},{scopeEditing:true,attention:{kind:'recovery',reason:'private-anchor-mismatch',action:'recover'}}).status,'recovery');
console.log(JSON.stringify({pass:true,checks}));
