// Interrupted user layout + change to a different note + scope expansion.
import assert from 'node:assert/strict';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createLayoutEditor,createLayoutModel,createLayoutStore} from '../dist/graph-core.mjs';
import {probeSchema3Snapshot} from '../src/sync/layout-prototype.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';

async function run({rename=true,expand=true,published=false,stop=null,large=false,again=null,afterWrite=false,folder=false}){
 const originalCount=large?114:2;
 const files=Array.from({length:originalCount+6},(_,i)=>({
  path:(i<originalCount?(folder?'Synthetic/'+i+'/':'Synthetic/'):'Projects/')+i+'.md',
  text:'# First\nBody\n# Second\n'+Array.from({length:large?(i<64?26:25):0},(_,j)=>'# H'+j+'\n').join('')
 }));
 const d=await refreshDevice({files});
 const restart=async()=>{await d.reopen();await d.host.resumeEasySync();await d.host.settled();};
 const count=async()=>(await d.transport.adapter.list('Knowledge Map Sync/scoped-v1/'+d.host.state().selected.vault+'/ops')).files.length;
 const state=()=>{
  const current=d.host.scopeState();
  return {notes:current.accepted.graphBasis.files.length,pending:current.pending?.record.intent??null,
   reason:d.host.state().attention?.reason??null,projects:d.active().pipeline.config.include.includes('Projects/**')};
 };
 const save=include=>{
  const {settings,pipeline}=structuredClone(d.active());
  pipeline.config.include=include;
  return d.host.saveSettings({settings,pipeline});
 };
 try{
  await d.host.startEasySync();
  assert.equal((await save(['Synthetic/**'])).kind,'saved');
  const g=d.graph(),radius=g.meta.layout_root_radius;
  assert.equal(g.nodes.filter(n=>n.kind==='note').length,originalCount);
  if(large)assert.equal(g.nodes.filter(n=>n.kind==='heading').length,3142);
  const model=createLayoutModel(g.nodes,radius),editor=createLayoutEditor(g.nodes,radius);
  const n=folder?g.nodes.find(n=>n.kind==='folder'&&n.id==='Synthetic/0'):g.nodes.find(n=>n.path===files[0].path&&n.title==='Second');
  editor.begin(n.id);editor.move(n.x+4,n.y+2);editor.commit();
  const key=model.groupKey(n.id);
  let edit;
  await createLayoutStore(d.host.store.snapshot(),async value=>{edit=value;}).command({},'edit',key,model.capture(key));
  d.hook(step=>{if(step===(published?'scoped:after-write':'scoped:before-write')){d.hook(()=>{});d.invalidate();}});
  await d.host.saveLayout(edit);await d.host.settled();
  const original=d.host.scopeState().pending;
  assert.equal(original?.record.intent,'user');
  const history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault);
  assert.equal((await history.scan()).records.some(r=>r.id===original.id),published);
  if(rename)files[1].text=files[1].text.replace('First','Other');
  if(stop==='missing')files.splice(1,1);
  if(stop==='geometry')files[0].text+='# Another heading\n';
  await restart();
  assert.deepEqual(d.host.scopeState().pending,original);
  assert.equal(state().reason,'publication-review-required');
  if(stop!=='missing')assert.equal(probeSchema3Snapshot(edit,d.model).ok,stop!=='geometry');
  const before=await count();
  if(stop==='bypass'){
   assert.equal((await d.host.resumePublication({confirmed:true})).reason,'publication-review-required');
   assert.equal(await count(),before);assert.deepEqual(d.host.scopeState().pending,original);
   return;
  }
  d.host.setScopeEditing(expand);
  const apply=()=>save(['Synthetic/**','Projects/**']);
  if(expand)assert.equal((await apply()).reason,'publication-review-required');
  const cancelled=await d.host.previewPublication();
  d.host.discardReview(cancelled.token);
  assert.equal(await count(),before);
  assert.deepEqual(d.host.scopeState().pending,original);
  const review=await d.host.previewPublication();
  assert.equal(review.kind,'publication-review');
  const peer=async()=>{
   const id='f'.repeat(32);
   const other={...original.record,id,operation:{...original.record.operation,id}};
   if(stop==='updated-peer'||stop==='concurrent-peer'){
    const nodes=d.graph().nodes;
    other.graphBasis=await createGraphBasis({files:nodes.filter(n=>n.kind==='note'),nodes,compatibility:d.host.scopeState().accepted.contract.compatibility});
   }
   assert.equal((await history.writeRecord(other)).kind,'written');
  };
  if(stop==='peer'||stop==='updated-peer')await peer();
  if(stop==='concurrent-peer')d.hook(async step=>{if(step==='scoped:after-write'){d.hook(()=>{});await peer();}});
  if(stop==='late-peer')d.hook(async step=>{if(step==='scoped:before-write'){d.hook(()=>{});await peer();}});
  if(stop==='stale')d.invalidate();
  const interruptedAt=afterWrite?'scoped:after-write':'scoped:before-write';
  if(stop==='interrupt')d.hook(step=>{if(step===interruptedAt){d.hook(()=>{});d.invalidate();}});
  let result=await d.host.confirmPublication(review.token);
  if(stop==='interrupt'){
   assert.equal(result.kind,'held');assert.equal(await count(),before+Number(afterWrite));
   if(again)files[1].text=files[1].text.replace('Other',again);
   await restart();
   const retry=await d.host.previewPublication();
   result=await d.host.confirmPublication(retry.token);
  }else if(stop){
   assert.equal(result.kind,'held',stop);
   assert.equal(await count(),before+Number(stop.endsWith('peer'))+Number(stop==='concurrent-peer'),stop);
   assert.deepEqual(d.host.scopeState().pending.proposal,original.proposal);
   assert.ok(d.host.state().session.localState.layoutDraft);
   assert.equal(state().projects,false);
   return;
  }
  assert.equal(result.kind,'accepted',result.reason);
  assert.deepEqual(d.host.scopeState().accepted.snapshot.groups,edit.groups);
  assert.deepEqual(d.host.scopeState().accepted.snapshot.structures,edit.structures);
  assert.equal(d.host.state().session.localState.layoutDraft,null);
  const reviewedCount=before+1+Number(afterWrite&&!!again);
  assert.equal(await count(),reviewedCount);
  const scan=await history.scan();
  if(rename){
   assert.equal(scan.records.some(r=>r.id===original.id),published);
   assert.ok(d.host.scopeState().archivedPending.some(p=>p.id===original.id));
   if(published){
    let head=scan.records.find(r=>r.id===d.host.scopeState().accepted.heads[0]);
    if(afterWrite&&again)head=scan.records.find(r=>r.id===head.operation.parents[0]);
    assert.ok(head.parents.includes(original.id));
   }
  }
  if(expand)assert.equal((await apply()).kind,'saved');
  d.host.setScopeEditing(false);await restart();
  assert.deepEqual(state(),{notes:originalCount+(expand?6:0),pending:null,reason:null,projects:expand});
  assert.equal(await count(),reviewedCount+Number(expand));
  assert.equal(d.graph().nodes.filter(n=>n.kind==='note').length,state().notes);
  assert.deepEqual(Object.keys(d.host.scopeState().accepted.snapshot.groups),Object.keys(edit.groups));
  assert.deepEqual(d.host.scopeState().accepted.snapshot.groups[key].points,edit.groups[key].points);
  if(!expand)assert.deepEqual(d.host.scopeState().accepted.snapshot.groups,edit.groups);
  const receiver=await refreshDevice({transport:d.transport,files});
  try{
   await receiver.host.startEasySync();await receiver.host.receive();
   assert.deepEqual(receiver.host.scopeState().accepted.snapshot,d.host.scopeState().accepted.snapshot);
   assert.equal(receiver.host.scopeState().accepted.graphBasis.files.length,state().notes);
  }finally{await receiver.close();}
 }finally{await d.close();}
}

for(const scenario of [
 {folder:true},{stop:'interrupt',again:'First'},{stop:'interrupt',published:true,again:'Next'},
 {stop:'interrupt',published:true,again:'Next',afterWrite:true},
 {stop:'updated-peer'},{stop:'concurrent-peer'},{stop:'bypass'},{rename:false},{large:true},{expand:false},{published:true},
 {stop:'geometry'},{stop:'missing'},{stop:'peer'},{stop:'late-peer'},{stop:'stale'},{stop:'interrupt'}
]){
 await run(scenario);console.log('Reviewed user layout',scenario);
}
