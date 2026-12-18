import {restoreScopeCenters} from './scope-geometry.mjs';
import {planLayoutRepair,repairOperation} from './layout-repair.mjs';
import {scopePlanOptions} from './scope-review-options.mjs';
import {cloneBoundedSyncJson} from './causal-prototype.mjs';
import {syncContentHash} from './persistence-prototype.mjs';
import {planScopedHistory,projectScopedLayouts} from './scoped-history.mjs';
import {validateScopedRecord} from './scoped-wire.mjs';
import {validateSchema3Snapshot,probeSchema3Snapshot,planSchema3Transactions} from './layout-prototype.mjs';
import {createLayoutActionAuthor,randomSyncOperationId} from './author-prototype.mjs';
import {reviewSchema3Conflict,buildSchema3ConflictResolution} from './conflict-resolution-prototype.mjs';
import {createScopeContract} from './scope-contract.mjs';
import {compareGraphBasis} from './graph-basis.mjs';
import {checkLegacyScopeOrigin} from './scoped-migration.mjs';
const clone=v=>cloneBoundedSyncJson(v),canonical=v=>JSON.stringify(clone(v));
const empty=revision=>({schemaVersion:3,revision,groups:{},structures:{}});
const idPattern=/^[a-f0-9]{32}$/;
export function createScopedSession({vault,installation,storage,history,legacyHistory=null,createModelForScope,prepareScope=null,nextId=randomSyncOperationId,getEpoch=()=>0,getGraphEpoch=getEpoch,checkpoint=async()=>{}}={}){
 if(!idPattern.test(vault)||!idPattern.test(installation))throw Error('scoped-session-identity');
  let state=null,opened=false,closed=false,tail=Promise.resolve(),cache=new Map(),prepared=new Map(),preparedEpoch=null,lastPlan=null,planMemo=null;
 const reviews=new WeakMap();
 const queue=fn=>{const work=tail.catch(()=>{}).then(()=>{if(!opened||closed)throw Error('scoped-session-closed');return fn();});tail=work;return work;};
 const view=()=>clone(state);
 async function save(next){await storage.saveState(clone(next));state=clone(next);}
 async function archive(records){const refs=new Map(state.refs.map(r=>[r.id,r.hash]));
  for(const r of records){const hash=await syncContentHash(canonical(r));if(refs.has(r.id)&&refs.get(r.id)!==hash)throw Error('scoped-private-id-conflict');await storage.putRecord(r);cache.set(r.id,r);refs.set(r.id,hash);}
  return [...refs].map(([id,hash])=>({id,hash})).sort((a,b)=>a.id<b.id?-1:1);
 }
 async function prepare(contract){
  const currentEpoch=getGraphEpoch();if(currentEpoch!==preparedEpoch){preparedEpoch=currentEpoch;prepared.clear();}
  const key=canonical(contract);if(!prepared.has(key)){const p=prepareScope?await prepareScope(contract):{createModel:()=>createModelForScope(contract)};if(currentEpoch!==getGraphEpoch())throw Error('scope-prepared-changed');prepared.set(key,p);}return prepared.get(key);
 }
 async function legacy(origin){if(!origin||!legacyHistory)return {kind:'compatible'};try{return await checkLegacyScopeOrigin(origin,await legacyHistory.scan());}catch{return {kind:'blocked',reason:'scope-legacy-scan-unavailable'};}}
 async function inspect({intent=state.pending?.record}={}){
  if(preparedEpoch!==getGraphEpoch()){prepared.clear();preparedEpoch=getGraphEpoch();}const scan=await history.scan({intent});
  if(scan.blockers?.some(b=>!b.ownPrefix))return {kind:'blocked',reason:'scoped-input-blocked',scan};
  const known=new Map(scan.records.map(r=>[r.id,r]));
  if(state.accepted)for(const ref of state.accepted.recordRefs){const found=known.get(ref.id);if(!found||await syncContentHash(canonical(found))!==ref.hash)return {kind:'waiting',reason:found?'accepted-record-changed':'accepted-record-missing',scan};}
  const indexed=planScopedHistory(scan.records,{vault,indexOnly:true});if(!['indexed','empty'].includes(indexed.kind))return {...indexed,scan};
  for(const r of indexed.scopes??[])await prepare(r.contract);
  const basis=contract=>prepared.get(canonical(contract))?.graphBasis;
  // The full plan is a pure function of the shared records, the accepted
  // receipt and the graph epoch. Recomputed on every wake it was the dominant
  // cost of an idle sync host; reuse it while the scanned fingerprint is the
  // same, so a peer write or a damaged file still forces a fresh plan.
  const planKey=[scan.fingerprint,getGraphEpoch(),getEpoch(),state.accepted?.fingerprint??'',intent?.id??'',intent?.expectedFingerprint??intent?.expected??''].join('|');
  const cachedPlan=planMemo&&planMemo.key===planKey?planMemo.value:null;
  const result=cachedPlan??planScopedHistory(scan.records,{vault,createModelForScope:contract=>prepared.get(canonical(contract)).createModel(),getGraphBasis:basis});
  if(!cachedPlan)planMemo={key:planKey,value:result};
  if(result.selectedScope){const checked=await legacy(result.selectedScope.origin);if(checked.kind!=='compatible')return {...result,kind:checked.kind,reason:checked.reason,scan};}
  lastPlan={...result,scan};return lastPlan;
 }
 function context(){
  if(!state.accepted)throw Error('scoped-not-accepted');
  const roots=state.accepted.scopeRefs.map(id=>cache.get(id));if(roots.some(r=>!r))throw Error('scoped-private-scope-missing');
  const records=state.accepted.recordRefs.map(r=>cache.get(r.id));const projected=projectScopedLayouts(records,roots);
  return {records:projected.records,checkpointIds:projected.checkpointIds,scopes:roots};
 }
  async function accept(plan,{canContinue=()=>true,inventoryFingerprint}={}){
   const graphEpoch=getGraphEpoch(),writeEpoch=getEpoch();
  const refs=await archive(plan.retained),recordRefs=refs.filter(r=>plan.retained.some(op=>op.id===r.id));
  const accepted={scopeRef:plan.selectedScope.id,scopeRefs:plan.scopeRefs,contract:plan.selectedScope.contract,graphBasis:plan.graphBasis,snapshot:plan.proposal,recordRefs,heads:plan.heads,origin:plan.selectedScope.origin};
  accepted.fingerprint=await syncContentHash(canonical(accepted));
  await checkpoint('scoped:before-accept');const prior=state.pending,publications=[...(state.publications??[])];if(prior?.record.kind==='layout'&&prior.record.intent==='user'&&prior.beforeFingerprint)publications.push({beforeFingerprint:prior.beforeFingerprint,afterFingerprint:accepted.fingerprint,operationId:prior.id,...(prior.repairedFrom?{repairedFrom:prior.repairedFrom}:{})});
  const checked=await history.scan({intent:state.pending?.record});
   if(!canContinue()||graphEpoch!==getGraphEpoch()||writeEpoch!==getEpoch()||preparedEpoch!==getGraphEpoch()||checked.fingerprint!==inventoryFingerprint)return {kind:'held',reason:'scoped-input-changed',state:view()};
  // A crash after acceptance must not resurrect an already applied request.
  const applied=state.scopeIntent&&canonical(state.scopeIntent.contract)===canonical(accepted.contract);
  await save({...state,...(applied?{scopeIntent:null}:{}),refs,accepted,pending:null,publications:publications.slice(-128),...(state.localScopeDraft?{archivedLocalWork:[...(state.archivedLocalWork??[]),state.localScopeDraft],localScopeDraft:null}:{})});await checkpoint('scoped:after-accept');
  return {kind:'accepted',state:view()};
 }
 async function stageRecord(record,extra={}){
  if(state.pending)throw Error('scoped-pending-work');
  validateScopedRecord(record,{vault});await checkpoint('scoped:before-intent');await save({...state,pending:{id:record.id,record,...extra}});await checkpoint('scoped:after-intent');return {kind:'staged',id:record.id};
 }
 async function stageScopeInternal(contract,{snapshot,graphBasis,intent='user',origin=state.accepted?.origin??null,parents,choice=null,desiredSettings=null,allowGraphTransition=false}={}){
  const checked=createScopeContract({...contract.scope,layout:contract.compatibility.layout});
  if(canonical(checked)!==canonical(contract))throw Error('scope-contract');
  const scan=await history.scan();if(scan.blockers?.length)throw Error('scoped-input-blocked');
  const sourcePlan=planScopedHistory(scan.records,{vault,createModelForScope:()=>({keys:()=>[],apply:()=>({restored:0,skipped:0}),reconcile:s=>s})});
  const selectedParents=parents??state.accepted?.heads??sourcePlan.heads??[];
  const logicalId=['bootstrap','migration','structure'].includes(intent)?(await syncContentHash('KM-SYNC-SCOPED-ROOT-1\\n'+canonical({vault,parents:selectedParents,contract:checked,snapshot,graphBasis,intent,origin}))).slice(0,32):nextId();
  const record={protocol:1,kind:'scope',vault,id:logicalId,parents:selectedParents,contract:checked,checkpoint:validateSchema3Snapshot(snapshot),graphBasis,intent,origin};
  if(intent==='user')await save({...state,provenance:{...state.provenance,scopeEdited:true}});
  return stageRecord(record,{choice,desiredSettings,allowGraphTransition});
 }
 // An interrupted retry can have several already-written predecessors. Trace
 // only the exact same edit back to the accepted heads. inspect has already
 // verified the hashes of the accepted records.
 function matchesReviewedChain(plan,p,a){
  const byId=new Map(plan.scan.records.map(r=>[r.id,r]));
  const archived=new Map((state.archivedPending??[]).map(item=>[item.id,item]));
  const sameIds=(ids,other)=>canonical([...ids].sort())===canonical([...other].sort());
  const roots=new Set([a.scopeRef,...a.heads]),chain=new Set();
  let cursor=p,heads=a.heads;
  while(cursor){
   const r=cursor.record;
   if(chain.has(r.id)||r.id!==cursor.id||r.kind!=='layout'||r.intent!=='user'||r.scopeRef!==a.scopeRef||
      cursor.desiredSettings||cursor.choice||cursor.beforeFingerprint!==a.fingerprint||
      canonical(cursor.proposal??null)!==canonical(p.proposal)||canonical(r.operation.changes)!==canonical(p.record.operation.changes))return false;
   if(cursor!==p||byId.has(r.id)){
    if(canonical(byId.get(r.id)??null)!==canonical(r))return false;
    if(!chain.size)heads=[r.id];
    chain.add(r.id);
   }
   if(sameIds(r.parents,roots))return sameIds(plan.heads,heads)&&byId.size===a.recordRefs.length+chain.size;
   const [parent]=r.operation.parents;
   if(!cursor.refreshInventory||r.operation.parents.length!==1||!sameIds(r.parents,[a.scopeRef,parent]))return false;
   cursor=archived.get(parent);
  }
  return false;
 }
 // A reviewed user edit can outlive the graph it was authored against. Never
 // change an immutable record in place or infer coordinates from a partial fit.
 async function refreshReviewedUserLayout(plan,canContinue,repair){
  const p=state.pending,a=state.accepted,scan=plan.scan,old=p.record;
  const held=reason=>({kind:'held',reason});
  if(!a||!p.proposal||state.localScopeDraft||!matchesReviewedChain(plan,p,a))return held('publication-review-changed');
  const graphEpoch=getGraphEpoch(),writeEpoch=getEpoch();
  const current=()=>graphEpoch===getGraphEpoch()&&writeEpoch===getEpoch()&&canContinue();
  const prepared=await prepare(a.contract),model=()=>prepared.createModel();
  const basis=prepared.graphBasis;
  if(compareGraphBasis(basis,old.graphBasis).kind==='waiting'||compareGraphBasis(basis,a.graphBasis).kind==='waiting')return held('waiting-note');
  if(scan.blockers.length)return held('scoped-input-blocked');
  const written=scan.records.find(r=>r.id===old.id);
  let proposal=p.proposal,affected=null;
  if(repair){
   if(!written||repair.source!==p.id||repair.fingerprint!==scan.fingerprint||canonical(repair.basis)!==canonical(basis))return held('publication-review-changed');
   const checked=planLayoutRepair(p.proposal,model);
   if(!checked||canonical(checked.target)!==canonical(repair.target))return held('publication-review-changed');
   proposal=checked.target;affected=checked.affected;
  }else if(!probeSchema3Snapshot(p.proposal,model).ok)return held('graph-incompatible');
  const id=nextId();
  if(id===old.id||scan.records.some(r=>r.id===id))return held('scoped-id-conflict');
  const operation=affected?repairOperation(p.proposal,proposal,affected,old,id):{...old.operation,id,parents:written?[old.id]:old.operation.parents};
  const record=validateScopedRecord({...old,id,operation,parents:written?[old.scopeRef,old.id]:old.parents,graphBasis:basis},{vault});
  const candidate=planScopedHistory([...scan.records,record],{vault,createModelForScope:model,localGraphBasis:basis});
  if(candidate.kind!=='candidate'||canonical(candidate.proposal)!==canonical(proposal))return held('graph-incompatible');
  const latest=await history.scan({intent:old});
  if(!current()||latest.fingerprint!==scan.fingerprint)return held('scoped-input-changed');
  // One journal save preserves the old intent through a crash. Use the same
  // inventory guard as a structure refresh, including after a cold restart.
  await save({...state,archivedPending:[...(state.archivedPending??[]),p],
   pending:{...p,id,record,proposal,...(affected?{repairedFrom:p.id}:{}),allowGraphTransition:true,refreshInventory:clone(scan.inventory)}});
  return {kind:'restaged'};
 }
 async function publishInternal({canContinue=()=>true,reviewedUserLayout=false,repair=null}={}){
  if(!state.pending)return {kind:'noop',state:view()};
  const record=state.pending.record,origin=record.kind==='scope'?record.origin:state.accepted?.origin;
  const compatible=await legacy(origin);if(compatible.kind!=='compatible')return {kind:'held',reason:compatible.reason,state:view()};
  const before=await inspect();
  const userLayout=record.kind==='layout'&&record.intent==='user';
  if(userLayout){
   if(before.kind==='waiting')return {kind:'held',reason:before.reason};
   if(!state.accepted)return {kind:'held',reason:'scope-join-required'};
   if(prepareScope){
    const actual=await prepare(state.accepted.contract);
    if(repair&&(!reviewedUserLayout||!actual.graphBasis||compareGraphBasis(actual.graphBasis,record.graphBasis).kind==='compatible'))return {kind:'held',reason:'publication-review-changed'};
    if(actual.graphBasis&&compareGraphBasis(actual.graphBasis,record.graphBasis).kind!=='compatible'){
     // A peer may already have advanced the shared graph to our current
     // basis. A compatible shared head does not validate our stale intent.
     if(before.kind!=='candidate'&&before.reason!=='graph-incompatible')return {kind:'held',reason:before.reason??'publication-review-changed'};
     if(!reviewedUserLayout)return {kind:'held',reason:'publication-review-required'};
     const refreshed=await refreshReviewedUserLayout(before,canContinue,repair);
     if(refreshed.kind!=='restaged')return refreshed;
     return publishInternal({canContinue});
    }
   }
  }
  if(before.kind==='waiting'&&!(state.pending.allowGraphTransition&&before.reason==='waiting-note'))return {kind:'held',reason:before.reason,state:view()};if(before.kind==='blocked'&&!['baseline-incompatible','geometry-or-structure','identity-context','graph-incompatible-or-conflict'].includes(before.reason)&&!(state.pending.allowGraphTransition&&before.reason==='graph-incompatible'))return {kind:'held',reason:before.reason,state:view()};
   if(!canContinue())return {kind:'held',reason:'scoped-view-changed',state:view()};
  let expectedFingerprint=null,inventoryMatches;
  if(state.pending.refreshInventory){
   const hash=await syncContentHash(canonical(record)),own=item=>item.name.split('/').at(-1).startsWith(record.id+'.'+hash+'.')&&item.hash===hash;
   inventoryMatches=scan=>canonical(scan.inventory.filter(item=>!own(item)))===canonical(state.pending.refreshInventory);
   if(!inventoryMatches(before.scan))return {kind:'held',reason:'scoped-input-changed',state:view()};
   expectedFingerprint=before.scan.fingerprint;
  }
  await checkpoint('scoped:before-write');const written=await history.writeRecord(record,{canContinue,expectedFingerprint});if(written.kind!=='written')return written;await checkpoint('scoped:after-write');
  const plan=await inspect();
  if(userLayout&&inventoryMatches&&!inventoryMatches(plan.scan))return {kind:'held',reason:'scoped-input-changed',state:view()};
  if(plan.kind!=='candidate'&&record.kind==='scope'&&record.intent==='bootstrap'&&['graph-incompatible','graph-basis-branches'].includes(plan.reason)&&!Object.keys(record.checkpoint.groups).length&&!plan.retained?.some(r=>r.kind==='scope'?['user','migration','resolution'].includes(r.intent):r.intent!=='structure')){
   const actual=await prepare(record.contract),required=new Set((plan.scopes??[record]).flatMap(r=>r.graphBasis.files.map(f=>f.path))),present=new Set(actual.graphBasis.files.map(f=>f.path));
   if([...required].every(path=>present.has(path))&&canContinue()){const refs=await archive(plan.retained??plan.scan.records);await save({...state,refs,archivedPending:[...(state.archivedPending??[]),state.pending],pending:null});await stageScopeInternal(record.contract,{snapshot:record.checkpoint,graphBasis:actual.graphBasis,intent:'structure',parents:plan.heads,origin:record.origin,allowGraphTransition:true});return publishInternal({canContinue});}
  }
   if(plan.kind!=='candidate')return {kind:'held',reason:plan.reason??plan.kind,attention:plan.kind,state:view()};
   const again=await history.scan({intent:record});if(again.fingerprint!==plan.scan.fingerprint||!canContinue())return {kind:'held',reason:'scoped-input-changed',state:view()};
  let acceptedPlan=plan;
  if(record.intent!=='bootstrap'||plan.selectedScope.id===record.id){
   const selected=branchRecords(record.kind==='scope'?record.id:record.scopeRef,plan.scan.records);
   const byId=new Map(plan.scan.records.map(r=>[r.id,r])),ids=new Set(),todo=[record.id];while(todo.length){const id=todo.pop();if(ids.has(id))continue;ids.add(id);for(const parent of byId.get(id)?.parents??[])todo.push(parent);}
   const own=planScopedHistory(selected.filter(r=>ids.has(r.id)),{vault,createModelForScope:c=>prepared.get(canonical(c)).createModel(),getGraphBasis:c=>prepared.get(canonical(c))?.graphBasis});
    if(own.kind!=='candidate')return {kind:'held',reason:own.reason??own.kind,state:view()};acceptedPlan=own;
  }
  const result=await accept(acceptedPlan,{canContinue,inventoryFingerprint:plan.scan.fingerprint});return result.kind==='accepted'&&!canContinue()?{...result,kind:'accepted-deferred'}:result;
 }
 // Only a locally retained, already published, pure structural chain may be
 // superseded automatically. User operations and unknown peer work are never
 // inferred from a graph mismatch.
 async function refreshPublishedStructure({canContinue=()=>true}={}){
  const pending=state.pending,a=state.accepted;
  const held=reason=>({kind:'held',reason});
  const pure=p=>p?.record.kind==='scope'&&p.record.intent==='structure'&&p.allowGraphTransition===true&&!p.desiredSettings&&!p.choice&&a&&canonical(p.record.contract)===canonical(a.contract)&&canonical(p.record.checkpoint)===canonical(a.snapshot)&&canonical(p.record.origin)===canonical(a.origin);
  if(!pure(pending)||state.localScopeDraft)return held('structure-refresh-review-required');
  const epoch=getGraphEpoch(),writeEpoch=getEpoch(),current=()=>epoch===getGraphEpoch()&&writeEpoch===getEpoch()&&canContinue();
  const plan=await inspect(),scan=plan.scan;
  const prepared=await prepare(a.contract),compared=compareGraphBasis(prepared.graphBasis,pending.record.graphBasis);
  if(compared.kind==='compatible')return {kind:'noop'};
  if(compared.kind==='waiting')return held('waiting-note');
  if((plan.kind!=='candidate'&&plan.reason!=='graph-incompatible')||scan.blockers.length)return held(plan.reason??'structure-refresh-review-required');
  // The published position of an unchanged intent may already equal the
  // accepted snapshot. An absent record is a different fact: the intent was
  // journaled and then lost, never published, so it must not be superseded
  // silently by this automatic refresh path.
  const byId=new Map(scan.records.map(r=>[r.id,r]));
  if(!byId.has(pending.id))return held('structure-pending-unpublished');
  if(canonical(byId.get(pending.id)??null)!==canonical(pending.record))return held('structure-publication-unverified');
  // Every record beyond acceptance must belong to this exact local refresh
  // chain, ending at the accepted heads. No concurrent or late record is lost.
  const archived=new Map((state.archivedPending??[]).map(p=>[p.id,p])),chain=new Set(),terminals=new Set(),todo=[pending];
  while(todo.length){const p=todo.pop();if(chain.has(p.id)||!pure(p)||canonical(byId.get(p.id)??null)!==canonical(p.record))return held('structure-refresh-review-required');chain.add(p.id);
   for(const id of p.record.parents){if(a.heads.includes(id))terminals.add(id);else{const prior=archived.get(id);if(!prior)return held('structure-refresh-review-required');todo.push(prior);}}
  }
  const expected=new Set([...a.recordRefs.map(r=>r.id),...chain]);
  if(canonical([...terminals].sort())!==canonical([...a.heads].sort())||scan.records.length!==expected.size||scan.records.some(r=>!expected.has(r.id))||canonical(plan.heads)!==canonical([pending.id]))return held('structure-refresh-review-required');
  const present=new Set(prepared.graphBasis.files.map(f=>f.path));
  if(a.graphBasis.files.some(f=>!present.has(f.path))||pending.record.graphBasis.files.some(f=>!present.has(f.path)))return held('waiting-note');
  if(!probeSchema3Snapshot(a.snapshot,()=>prepared.createModel()).ok)return held('graph-incompatible');
  const parents=[pending.id],snapshot=a.snapshot,graphBasis=prepared.graphBasis,intent='structure',contract=a.contract,origin=a.origin;
  const id=(await syncContentHash('KM-SYNC-SCOPED-ROOT-1\\n'+canonical({vault,parents,contract,snapshot,graphBasis,intent,origin}))).slice(0,32);
  const record=validateScopedRecord({protocol:1,kind:'scope',vault,id,parents,contract,checkpoint:snapshot,graphBasis,intent,origin},{vault});
  const candidate=planScopedHistory([...scan.records,record],{vault,createModelForScope:()=>prepared.createModel(),localGraphBasis:graphBasis});
  if(candidate.kind!=='candidate'||canonical(candidate.proposal)!==canonical(snapshot))return held(candidate.reason??'graph-incompatible');
  await checkpoint('scoped:before-structure-refresh');
  const beforeArchive=await history.scan({intent:pending.record});
  if(!current()||beforeArchive.fingerprint!==scan.fingerprint)return held('scoped-input-changed');
  const refs=await archive(scan.records);
  // Archive the original and replace the pending in one durable journal event:
  // a crash can leave either intent, never a gap that forgets both.
  const beforeSave=await history.scan({intent:pending.record});
  if(!current()||beforeSave.fingerprint!==scan.fingerprint)return held('scoped-input-changed');
  await save({...state,refs,archivedPending:[...(state.archivedPending??[]),pending],pending:{id,record,choice:null,desiredSettings:null,allowGraphTransition:true,refreshInventory:clone(scan.inventory)}});
  return {kind:'staged',id};
 }
 // An explicitly reviewed continuation may discard a local structural intent
  // that provably never reached the shared log: it is absent from a clean scan,
  // matches the reviewed inventory fingerprint, and is a pure automatic
  // structure intent over the current acceptance. Published or concurrent work
  // never takes this path; any doubt falls back to the review responses above.
  async function archiveUnpublishedStructure({fingerprint}={}){
   const pending=state.pending,a=state.accepted,held=reason=>({kind:'held',reason});
   const record=pending?.record;
   const derived=!!record&&(record.kind==='scope'||record.kind==='layout')&&record.intent==='structure'&&pending.allowGraphTransition===true&&!pending.desiredSettings&&!pending.choice&&!!a;
   // A layout record has no contract/checkpoint copy: it is the automatic
   // reconcile change over the accepted snapshot, so intent 'structure' plus the
   // accepted scope ref proves it carries no user decision.
   const pure=derived&&(record.kind==='layout'?record.scopeRef===a.scopeRef:canonical(record.contract)===canonical(a.contract)&&canonical(record.checkpoint)===canonical(a.snapshot)&&canonical(record.origin)===canonical(a.origin));
   if(!pure)return held('structure-pending-review-required');
   const scan=await history.scan({intent:pending.record});
   if(scan.blockers.length)return held('scoped-input-blocked');
   if(scan.records.some(r=>r.id===pending.id))return held('structure-publication-unverified');
   if(fingerprint!==undefined&&scan.fingerprint!==fingerprint)return held('scoped-input-changed');
   const refs=await archive(scan.records.filter(r=>!cache.has(r.id)||canonical(cache.get(r.id))===canonical(r)));
   await save({...state,refs,archivedPending:[...(state.archivedPending??[]),pending],pending:null});
   return {kind:'archived-unpublished'};
  }
  // A published structural layout that never advanced the acceptance is the
  // shape left by a concurrent graph edit during its write. It carries no
  // user decision: its snapshot is the accepted one and its only purpose is to
  // reconcile derived structures with the graph captured at resume time. When
  // this device still holds the sole head (no peer record descends from it),
  // the safe outcome is a successor that reconciles the same accepted snapshot
  // against the current graph: peers keep the old record as an ancestor, no
  // shared record is deleted and no user work is inferred. Any wider history
  // stays on the explicit review path.
  async function recoverStructureLayout({canContinue=()=>true}={}){
   const pending=state.pending,a=state.accepted,reason=r=>({kind:'held',reason:r});
   const pure=pending?.record.kind==='layout'&&pending.record.intent==='structure'&&pending.allowGraphTransition===true&&!pending.desiredSettings&&!pending.choice&&a;
   if(!pure)return reason('publication-review-required');
   const epoch=getGraphEpoch(),writeEpoch=getEpoch(),current=()=>epoch===getGraphEpoch()&&writeEpoch===getEpoch()&&canContinue();
   const scan=await history.scan({intent:pending.record});
   if(scan.blockers.length)return reason(scan.blockers[0]?.reason??'scoped-input-blocked');
   const byId=new Map(scan.records.map(r=>[r.id,r])),published=byId.get(pending.id);
   // Journaled but never written: the local intent is the only artifact. Silent
   // discarding stays on the explicit review path (the 1.0.7 contract).
   if(!published)return reason('publication-review-required');
   if(canonical(published)!==canonical(pending.record))return reason('structure-publication-unverified');
   const prepared=await prepare(a.contract),compared=compareGraphBasis(prepared.graphBasis,pending.record.graphBasis);
   if(compared.kind==='compatible')return reason('publication-review-required');
   if(compared.kind==='waiting')return reason('waiting-note');
   const descendants=scan.records.some(r=>r.parents.includes(pending.id));
   if(descendants)return reason('publication-review-required');
   const indexed=planScopedHistory(scan.records,{vault,createModelForScope:()=>prepared.createModel(),getGraphBasis:()=>prepared.graphBasis});
   const expected=new Set([...a.recordRefs.map(r=>r.id),pending.id]);
   if(indexed.kind!=='candidate'||canonical(indexed.heads)!==canonical([pending.id])||scan.records.length!==expected.size||scan.records.some(r=>!expected.has(r.id))||a.heads.some(id=>!pending.record.parents.includes(id)))return reason('publication-review-required');
   const present=new Set(prepared.graphBasis.files.map(f=>f.path));
   if(a.graphBasis.files.some(f=>!present.has(f.path))||pending.record.graphBasis.files.some(f=>!present.has(f.path)))return reason('waiting-note');
   if(!probeSchema3Snapshot(a.snapshot,()=>prepared.createModel()).ok)return reason('graph-incompatible');
   const c=context(),model=()=>prepared.createModel();
   const author=createLayoutActionAuthor({vault,createModel:model,nextId});
   const ctx={vault,sharedScanComplete:true,records:c.records,appliedIds:c.records.map(r=>r.id),localBaseline:a.snapshot};
   const proposal=author.prepareReconcile(ctx,{pathChanges:[]});
   if(proposal.kind!=='publish')return reason(proposal.reason??'graph-incompatible');
   const root=a.scopeRef,synthetics=new Set(c.checkpointIds);
   const operation={...proposal.operation,parents:[...new Set(proposal.operation.parents.map(id=>synthetics.has(id)?root:id))]};
   let record={protocol:1,kind:'layout',vault,id:operation.id,parents:[...new Set([root,pending.id])],scopeRef:root,graphBasis:prepared.graphBasis,intent:'structure',operation};
   const zero={...record,id:'0'.repeat(32),operation:{...operation,id:'0'.repeat(32)}};
   record.id=(await syncContentHash('KM-SYNC-SCOPED-STRUCTURE-1\\n'+canonical(zero))).slice(0,32);record.operation.id=record.id;
   validateScopedRecord(record,{vault});
   const candidate=planScopedHistory([...scan.records,record],{vault,createModelForScope:model,localGraphBasis:prepared.graphBasis});
   if(candidate.kind!=='candidate'||canonical(candidate.proposal)!==canonical(a.snapshot))return reason(candidate.reason??'graph-incompatible');
   await checkpoint('scoped:before-structure-recover');
   const before=await history.scan({intent:pending.record});
   if(!current()||before.fingerprint!==scan.fingerprint)return reason('scoped-input-changed');
   await save({...state,archivedPending:[...(state.archivedPending??[]),pending],pending:{id:record.id,record,choice:null,desiredSettings:null,allowGraphTransition:true}});
   return {kind:'restaged',id:record.id};
  }
  // Finish a structural layout record that was journaled but whose acceptance
  // was lost to a concurrent graph edit. The record is already durable and, if
  // the current plan is a plain candidate bounded to this device's own chain,
  // acceptance is the only missing step: rewriting it would be a second
  // publication of the same intent. Any peer work keeps the review path.
  async function settlePublishedLayout({canContinue=()=>true}={}){
   const pending=state.pending,a=state.accepted,reason=r=>({kind:'held',reason:r});
   const pure=pending?.record.kind==='layout'&&pending.record.intent==='structure'&&pending.allowGraphTransition===true&&!pending.desiredSettings&&!pending.choice&&a;
   if(!pure)return reason('publication-review-required');
   const plan=await inspect();
   if(plan.kind!=='candidate')return reason(plan.reason??plan.kind);
   const published=plan.scan.records.find(r=>r.id===pending.id);
   if(!published||canonical(published)!==canonical(pending.record))return reason('structure-publication-unverified');
   const expected=new Set([...a.recordRefs.map(r=>r.id),pending.id]);
   if(plan.scan.records.length!==expected.size||plan.scan.records.some(r=>!expected.has(r.id))||a.heads.some(id=>!pending.record.parents.includes(id)))return reason('publication-review-required');
   const result=await accept(plan,{canContinue,inventoryFingerprint:plan.scan.fingerprint});
   return result.kind==='accepted'&&!canContinue()?{...result,kind:'accepted-deferred'}:result;
  }
  function branchRecords(scopeId,all){
  const selected=all.filter(r=>r.kind==='layout'&&r.scopeRef===scopeId),byId=new Map(all.map(r=>[r.id,r])),ids=new Set([scopeId,...selected.map(r=>r.id)]),todo=[...ids];
  while(todo.length){const r=byId.get(todo.pop());for(const p of r?.parents??[])if(!ids.has(p)){ids.add(p);todo.push(p);}}
  return all.filter(r=>ids.has(r.id));
 }
 async function reviewInternal({localOption=null}={}){
  const plan=await inspect();if(!['scope-review','layout-review'].includes(plan.kind)&&!(localOption&&plan.kind==='candidate'))return {...plan,token:null};
  const options=[];if(localOption&&plan.kind==='candidate'){await prepare(localOption.contract);options.push({id:plan.selectedScope.id,contract:plan.selectedScope.contract,snapshot:plan.proposal,graphBasis:plan.graphBasis,origin:plan.selectedScope.origin},localOption);}
  if(!options.length)options.push(...scopePlanOptions(plan,{vault,prepared:c=>prepared.get(canonical(c)),nextId}));
  const token=Object.freeze({});reviews.set(token,{fingerprint:plan.scan.fingerprint,epoch:getEpoch(),accepted:state.accepted?.fingerprint??null,options,heads:plan.heads});
  return {kind:'review',scopeKind:plan.kind,token,options,heads:plan.heads};
 }
 return {
  async open(){
   const stored=await storage.readState();
   state=stored??{version:1,installation,accepted:null,pending:null,refs:[],provenance:{version:1,scopeEdited:false,layoutEdited:false,restored:false,uncertain:false}};
   if(state.version!==1||state.installation!==installation||!Array.isArray(state.refs)||state.refs.length>1024)throw Error('scoped-private-state');
   for(const ref of state.refs){const r=await storage.getRecord(ref.id,ref.hash);if(!r||r.id!==ref.id||await syncContentHash(canonical(validateScopedRecord(r,{vault})))!==ref.hash)throw Error('scoped-private-record');cache.set(r.id,r);}
   if(state.accepted){validateSchema3Snapshot(state.accepted.snapshot);if(!cache.has(state.accepted.scopeRef))throw Error('scoped-private-acceptance');}
   if(state.pending)validateScopedRecord(state.pending.record,{vault});opened=true;return view();
  },
  state:view,
  // An unapplied request belongs to the settings editor. It must never
  // override the accepted contract or be consumed by layout acceptance.
  setScopeIntent:(contract,expectedId)=>queue(async()=>{
   const previous=state.scopeIntent??null;
   if((previous?.id??null)!==expectedId)return {kind:'held',reason:'scope-intent-changed'};
   if(contract&&previous&&canonical(contract)===canonical(previous.contract))return {kind:'retained',id:previous.id};
   if(!contract&&!previous)return {kind:'discarded'};
   const next={...state};
   if(contract)next.scopeIntent={id:nextId(),contract:clone(contract),baseScope:state.accepted.scopeRef};
   else delete next.scopeIntent;
   await save(next);
   return contract?{kind:'retained',id:next.scopeIntent.id}:{kind:'discarded'};
  }),
  saveLocalScopeDraft: draft=>queue(async()=>{await save({...state,localScopeDraft:clone(draft),provenance:{...state.provenance,scopeEdited:true}});return {kind:'saved-local'};}),
  archiveLocalWork: work=>queue(async()=>{await save({...state,archivedLocalWork:[...(state.archivedLocalWork??[]),clone(work)]});}),
  acceptedContext:context,
  restoreCenters:(contract,prepared,current,next)=>restoreScopeCenters(state.accepted,cache,contract,prepared,current,next),
  prepared:contract=>prepared.get(canonical(contract))??null,
  preview:()=>queue(inspect),
  review:options=>queue(()=>reviewInternal(options)),
  stageScope:(contract,options)=>queue(()=>stageScopeInternal(contract,options)),
  stageLayout:(snapshot,{graphBasis,intent='user',pathChanges=[],allowGraphTransition=false}={})=>queue(async()=>{
   if(!state.accepted)throw Error('scoped-not-accepted');
   const target=validateSchema3Snapshot(snapshot),c=context(),p=await prepare(state.accepted.contract),model=()=>p.createModel();
   let proposal;
   const author=createLayoutActionAuthor({vault,createModel:model,nextId});
   const ctx={vault,sharedScanComplete:true,records:c.records,appliedIds:c.records.map(r=>r.id),localBaseline:state.accepted.snapshot};
   if(intent==='structure')proposal=author.prepareReconcile(ctx,{pathChanges});
   else{
    const groups=[...new Set([...Object.keys(target.groups),...Object.keys(state.accepted.snapshot.groups)])];
    const changes=groups.filter(g=>canonical([target.groups[g]??null,target.groups[g]?.note?target.structures[target.groups[g].note]??null:null])!==canonical([state.accepted.snapshot.groups[g]??null,state.accepted.snapshot.groups[g]?.note?state.accepted.snapshot.structures[state.accepted.snapshot.groups[g].note]??null:null])).map(group=>({group,value:target.groups[group]?{schemaVersion:3,record:target.groups[group],structures:target.groups[group].note?{[target.groups[group].note]:target.structures[target.groups[group].note]}:{}}:null}));
    if(!changes.length)return {kind:'noop'};proposal=author.prepareEdit(ctx,changes);
   }
   if(proposal.kind!=='publish')return proposal;
   if(intent==='user'&&canonical({...proposal.proposal,revision:0})!==canonical({...target,revision:0}))throw Error('scoped-layout-projection');
   const root=state.accepted.scopeRef,synthetics=new Set(c.checkpointIds);
   const operation={...proposal.operation,parents:[...new Set(proposal.operation.parents.map(id=>synthetics.has(id)?root:id))]};
   const scan=await history.scan();if(scan.blockers?.length)throw Error('scoped-input-blocked');
   const outer=planScopedHistory(scan.records,{vault,createModelForScope:model});
   const record={protocol:1,kind:'layout',vault,id:operation.id,parents:[...new Set([root,...(state.accepted.heads??[])])],scopeRef:root,graphBasis:graphBasis??state.accepted.graphBasis,intent,operation};
   if(intent==='user')await save({...state,provenance:{...state.provenance,layoutEdited:true}});
   if(intent==='structure'){const operation={...record.operation,id:'0'.repeat(32)};record.id=(await syncContentHash('KM-SYNC-SCOPED-STRUCTURE-1\\n'+canonical({...record,id:'0'.repeat(32),operation}))).slice(0,32);record.operation.id=record.id;}return stageRecord(record,{beforeFingerprint:state.accepted.fingerprint,proposal:proposal.proposal,allowGraphTransition});
  }),
  abandonPending:({fingerprint}={})=>queue(async()=>{
   if(!state.pending)return {kind:'held',reason:'no-pending'};
   const scan=await history.scan({intent:state.pending.record});if(scan.fingerprint!==fingerprint)return {kind:'held',reason:'shared-input-changed'};
   const refs=await archive(scan.records.filter(r=>!cache.has(r.id)||canonical(cache.get(r.id))===canonical(r)));
   await save({...state,refs,archivedPending:[...(state.archivedPending??[]),state.pending],pending:null});return {kind:'abandoned',retainedShared:true};
  }),
  refreshPublishedStructure:options=>queue(()=>refreshPublishedStructure(options)),
  recoverStructureLayout:options=>queue(()=>recoverStructureLayout(options)),
  settlePublishedLayout:options=>queue(()=>settlePublishedLayout(options)),
  archiveUnpublishedStructure:options=>queue(()=>archiveUnpublishedStructure(options)),
  publish:options=>queue(()=>publishInternal(options)),
  receive:({canContinue=()=>true}={})=>queue(async()=>{
   if(state.pending)return {kind:'held',reason:'local-action-pending'};if(state.localScopeDraft)return {kind:'held',reason:'local-scope-draft'};
   const plan=await inspect();if(plan.kind!=='candidate')return {kind:'held',reason:plan.reason??plan.kind,attention:plan.kind};
   if(!canContinue())return {kind:'held',reason:'scoped-view-changed'};
   if(plan.needsMerge){await stageScopeInternal(plan.selectedScope.contract,{snapshot:plan.proposal,graphBasis:plan.graphBasis,intent:'structure',origin:plan.selectedScope.origin,parents:plan.heads});return publishInternal({canContinue});}
   if(state.accepted&&canonical(plan.retained.map(r=>r.id).sort())===canonical(state.accepted.recordRefs.map(r=>r.id).sort())&&canonical(plan.proposal)===canonical(state.accepted.snapshot))return {kind:'noop'};
   const result=await accept(plan,{canContinue,inventoryFingerprint:plan.scan.fingerprint});return result.kind==='accepted'&&!canContinue()?{...result,kind:'accepted-deferred'}:result;
  }),
  confirmScope:(token,choice,{canContinue=()=>true}={})=>queue(async()=>{
   const review=reviews.get(token);reviews.delete(token);if(!review)return {kind:'held',reason:'scope-review-expired'};
   const scan=await history.scan();if(scan.fingerprint!==review.fingerprint||getEpoch()!==review.epoch||(state.accepted?.fingerprint??null)!==review.accepted||!canContinue())return {kind:'held',reason:'scope-review-changed'};
   const selected=review.options.find(o=>o.id===choice);if(!selected||selected.blocked)return {kind:'held',reason:selected?.blocked??'scope-choice-required'};
   const p=await prepare(selected.contract);if(!probeSchema3Snapshot(selected.snapshot,()=>p.createModel()).ok)return {kind:'held',reason:'graph-incompatible'};
   if(state.pending){const published=scan.records.find(r=>r.id===state.pending.id);if(!published||canonical(published)!==canonical(state.pending.record))return {kind:'held',reason:'local-action-pending'};const refs=await archive(scan.records);await save({...state,refs,archivedPending:[...(state.archivedPending??[]),state.pending],pending:null});}
   await stageScopeInternal(selected.contract,{snapshot:selected.snapshot,graphBasis:selected.graphBasis,intent:'resolution',origin:selected.origin,parents:review.heads,choice,allowGraphTransition:true});return publishInternal({canContinue});
  }),
  async exportArchive(){await tail.catch(()=>{});const refs=new Map(state.refs.map(r=>[r.id,r.hash]));const scan=await history.scan({captureRaw:true});const raw=new Map(cache);for(const r of scan.records){const hash=await syncContentHash(canonical(r));if(refs.has(r.id)&&refs.get(r.id)!==hash)continue;if(!raw.has(r.id))raw.set(r.id,r);}return {version:1,state:view(),records:[...raw.values()],inventory:scan.inventory??[],blockers:scan.blockers??[],rawContents:scan.rawContents??[]};},
  async close(){await tail.catch(()=>{});closed=true;prepared.clear();},
  settled:()=>tail.catch(()=>{})
 };
}
