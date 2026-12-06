import assert from 'node:assert/strict';
import {createScopedSession} from '../src/sync/scoped-session.mjs';
import {createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
const vault='a'.repeat(32),installation='b'.repeat(32),id=n=>n.toString(16).padStart(32,'0'),snapshot={schemaVersion:3,revision:0,groups:{},structures:{}};
const contract=createScopeContract({}),custom=createScopeContract({include:['PC/**']}),other=createScopeContract({include:['Mobile/**']});
const basis=await createGraphBasis({files:[],nodes:[],compatibility:contract.compatibility});
const root=(n,c=contract,parents=[],intent='user')=>({protocol:1,kind:'scope',vault,id:id(n),parents,contract:c,checkpoint:snapshot,graphBasis:basis,intent,origin:null});
function fixture(initial,start=100,preparedBasis=basis){let saved=null,next=start;const records=new Map(initial.map(r=>[r.id,r])),blobs=new Map();const s=createScopedSession({vault,installation,storage:{async readState(){return saved;},async saveState(v){saved=structuredClone(v);},async putRecord(r){blobs.set(r.id,structuredClone(r));},async getRecord(k){return blobs.get(k);}},history:{async scan(){return {records:[...records.values()],blockers:[],fingerprint:JSON.stringify([...records])};},async writeRecord(r){records.set(r.id,r);return {kind:'written'};}},nextId:()=>id(next++),prepareScope:async()=>({graphBasis:preparedBasis,createModel:()=>({keys:()=>[],apply:()=>({restored:0,skipped:0}),reconcile:s=>s})})});return {s,records};}
{
 const {s,records}=fixture([root(1,contract,[],'bootstrap'),root(2,contract,[],'bootstrap')]);await s.open();assert.equal((await s.receive()).kind,'accepted');
 assert.equal(s.state().accepted.scopeRefs.length,1,'equivalent roots require a durable merged scope before later edits');assert.equal(records.size,3);
}
{
 const {s}=fixture([root(1,custom)]);await s.open();
 const review=await s.review({localOption:{id:'local',contract:other,snapshot,graphBasis:basis,origin:null}});
 assert.equal(review.kind,'review','new device with actual local work receives explicit local/shared choice');
 assert.equal(review.options.length,2);const r=await s.confirmScope(review.token,'local');assert.equal(r.kind,'accepted');assert.deepEqual(s.state().accepted.contract.scope.include,['Mobile/**']);
}
{
 const {s,records}=fixture([root(1)]);await s.open();await s.receive();await s.stageScope(custom,{snapshot,graphBasis:basis,intent:'user'});
 const pending=s.state().pending.id;records.set(id(3),root(3,other,[id(1)]));
 assert.equal((await s.publish()).kind,'held');assert.equal(s.state().pending.id,pending);
 const review=await s.review();assert.equal(review.kind,'review');const result=await s.confirmScope(review.token,pending);
 assert.equal(result.kind,'accepted','written pending branch can be resolved without losing the pending work');assert.ok(s.state().archivedPending.some(p=>p.id===pending));
}
console.log('Equivalent genesis convergence, explicit local/shared adoption and retained pending conflict resolution passed.');

const genesis=[root(1,contract,[],'bootstrap'),root(2,contract,[],'bootstrap')];
const firstPeer=fixture(genesis,300),secondPeer=fixture(genesis,400);await firstPeer.s.open();await secondPeer.s.open();await firstPeer.s.receive();await secondPeer.s.receive();
assert.equal(firstPeer.s.state().accepted.scopeRef,secondPeer.s.state().accepted.scopeRef,'automatic root merge must have one logical identity across independent devices');
const staleSeed=fixture([],500);await staleSeed.s.open();await staleSeed.s.stageScope(contract,{snapshot,graphBasis:{...basis,geometryHash:'0'.repeat(64)},intent:'bootstrap'});const staleSeedId=staleSeed.s.state().pending.id;
const staleOutcome=await staleSeed.s.publish();assert.equal(staleOutcome.kind,'accepted','a neutral seed made stale before first acceptance may reconcile without discarding user work');
assert.deepEqual(staleSeed.s.state().accepted.graphBasis,basis);assert.ok(staleSeed.s.state().archivedPending.some(p=>p.id===staleSeedId));
let prepares=0;const longHistory=Array.from({length:10},(_,i)=>root(i+100,createScopeContract({include:['S'+i+'/**']}),i?[id(i+99)]:[]));
const preparedSession=createScopedSession({vault,installation,storage:{readState:async()=>null,saveState:async()=>{},putRecord:async()=>{},getRecord:async()=>null},history:{scan:async()=>({records:longHistory,blockers:[],fingerprint:'x'})},prepareScope:async()=>{prepares++;return {graphBasis:basis,createModel:()=>({keys:()=>[],apply:()=>({restored:0,skipped:0}),reconcile:s=>s})};}});
await preparedSession.open();await preparedSession.preview();await preparedSession.preview();assert.equal(prepares,1,'historical range revisions must not each rebuild the entire vault');await preparedSession.close();
