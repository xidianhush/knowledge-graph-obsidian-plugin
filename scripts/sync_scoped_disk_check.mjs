import assert from 'node:assert/strict';
let module=null;try{module=await import('../src/sync/scoped-session.mjs');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
assert.ok(module,'durable scoped session must exist');
const {createScopedSession}=module;
const {createScopeContract}=await import('../src/sync/scope-contract.mjs');
const {createGraphBasis}=await import('../src/sync/graph-basis.mjs');
const vault='a'.repeat(32),installation='b'.repeat(32),id=n=>n.toString(16).padStart(32,'0');
const contract=createScopeContract({include:['**']}),basis=await createGraphBasis({files:[],nodes:[],compatibility:contract.compatibility}),snapshot={schemaVersion:3,revision:0,groups:{},structures:{}};
const records=new Map(),blobs=new Map();let persisted=null,next=1,crash=null;
const storage={async readState(){return structuredClone(persisted);},async saveState(v){persisted=structuredClone(v);},async putRecord(r){blobs.set(r.id,structuredClone(r));},async getRecord(id){return structuredClone(blobs.get(id)??null);}};
const history={async scan(){return {records:[...records.values()],fingerprint:JSON.stringify([...records]),blockers:[]};},async writeRecord(r){records.set(r.id,structuredClone(r));return {kind:'written'};}};
const create=()=>createScopedSession({vault,installation,storage,history,nextId:()=>id(next++),createModelForScope:()=>({keys:()=>[],apply:()=>({restored:0,skipped:0}),reconcile:x=>x}),checkpoint:async p=>{if(crash===p){crash=null;throw Error('injected');}}});
let s=create();await s.open();await s.stageScope(contract,{snapshot,graphBasis:basis,intent:'bootstrap'});const pending=s.state().pending.id;
crash='scoped:after-write';await assert.rejects(()=>s.publish(),/injected/);
s=create();await s.open();assert.equal(s.state().pending.id,pending);assert.equal((await s.publish()).kind,'accepted');assert.equal(records.size,1);assert.equal(s.state().accepted.scopeRef,pending);
const before=s.state().accepted;await s.stageScope(contract,{snapshot,graphBasis:basis,intent:'user'});crash='scoped:before-accept';await assert.rejects(()=>s.publish(),/injected/);
s=create();await s.open();assert.deepEqual(s.state().accepted,before);await s.publish();assert.equal(records.size,2);
const saved=s.state().accepted;records.delete(saved.scopeRef);assert.equal((await s.receive()).kind,'held');assert.deepEqual(s.state().accepted,saved);
console.log('Scoped transaction interruption, retry same ID, no half acceptance and missing accepted records passed.');
