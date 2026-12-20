import {planLayoutRepair} from './layout-repair.mjs';
import {observeLayoutReview} from './review-state.mjs';
import {syncContentHash} from './persistence-prototype.mjs';
import {cloneBoundedSyncJson} from './causal-prototype.mjs';
import {createScopeContract,applySharedScope,normalizeSharedScope} from './scope-contract.mjs';
import {classifyLocalScopeWork,decideScopeJoin} from './scope-join-policy.mjs';
import {legacyScopeManifest} from './scoped-migration.mjs';
import {validateSchema3Snapshot,probeSchema3Snapshot} from './layout-prototype.mjs';
import {reconcileLocalLayout} from './historical-layout.mjs';
const clone=x=>cloneBoundedSyncJson(x),same=(a,b)=>JSON.stringify(clone(a))===JSON.stringify(clone(b));
const empty=revision=>({schemaVersion:3,revision:revision??0,groups:{},structures:{}});
// Device-local snapshots may retain outline guards from before an edit or rebuild,
// so their derived structures table can be missing or stale while the saved group
// membership and geometry are still exact. Repair only that device-local input:
// reconcileLocalLayout keeps every source group and point, while shared records
// keep using the strict validator.
function deviceLocalSnapshot(snapshot,prepared){
 try{return validateSchema3Snapshot(snapshot);}
 catch(error){if(error?.message!=='layout-identity')throw error;return reconcileLocalLayout(snapshot,()=>prepared.createModel());}
}
export function scopedCheckpoint(snapshot,prepared){
 const raw=deviceLocalSnapshot(snapshot,prepared),model=prepared.createModel();
 if(probeSchema3Snapshot(raw,()=>prepared.createModel()).ok)return raw;
 const reconciled=model.reconcile(clone(raw),{scopeChange:true}),result=empty(raw.revision);
 for(const [group,record]of Object.entries(reconciled.groups)){const next={...result,groups:{...result.groups,[group]:record},structures:{...result.structures,...(record.note&&reconciled.structures[record.note]?{[record.note]:reconciled.structures[record.note]}:{})}};
  if(probeSchema3Snapshot(next,()=>prepared.createModel()).ok){result.groups=next.groups;result.structures=next.structures;}}
 return result;
}
export function createScopeHostBridge({runtime,origin,store,coordinator,readEffective,prepareScope,getEpoch,getGraph,canWrite,isEditing,getEditEpoch=()=>0,getExternalEpoch=()=>0,runExclusive,beginWrite,deliver,legacyHistory,onStatus,getStructure,clearStructure}){
 const scoped=runtime.scoped;let attention=null,lastWritten=false,latestRevision='none';
 function legacyAcceptedLayout(){
  if(scoped.state().accepted)return null;
  const accepted=runtime.rawSession.state().accepted;
  // A verified legacy causal history supersedes its archived data.json. The
  // empty receipt used to discover scoped history does not supersede local work.
  return accepted?.operations.length?accepted.snapshot:null;
 }
 async function trackRevision(plan){const s=scoped.state(),local=coordinator.state();latestRevision=await syncContentHash(JSON.stringify([plan.heads??[],local.layoutDraft?.id??null,s.pending?.id??null,s.localScopeDraft?.contract??null]));}
 const held=reason=>({kind:'held',reason});
 function status(result,plan=null){
  const kind=plan?.kind??result.attention,reason=result.reason??plan?.reason;
  // Retain the planner hint through after() and later status observers.
  // A legitimate range/layout review is not an unverified-file conflict.
  if(['scope-review','layout-review'].includes(kind))result={...result,attention:kind};
  if(reason==='publication-review-required')attention={kind:'draftReview',reason,action:'publish'};
  else if(reason==='scope-decision-pending')attention={kind:'draftReview',reason,action:'scope'};
  else if(['scope-review','layout-review'].includes(kind)||reason==='local-scope-draft'||reason==='local-work-review')attention={kind:'conflict',reason:reason??kind,action:'scope'};
  else if(reason==='structure-pending-unpublished')attention={kind:'draftReview',reason,action:'publish'};
  else if(/legacy-new|origin-invalid|unverified|invalid|conflict|quarantine|budget/.test(reason??'')&&!['candidate'].includes(kind))attention={kind:/legacy-new|budget/.test(reason)?'paused':'damaged',reason,action:'recover'};
  else if(result.kind==='held'&&['scope-prepared-changed','scoped-view-changed','scoped-input-changed','layout-busy'].includes(reason))attention={kind:'updating',reason,action:null};
  else if(result.kind==='held')attention={kind:/draft|settings-editing/.test(reason??'')?'draftReview':'notes',reason:reason??'graph-incompatible',action:/scope-draft/.test(reason??'')?'scope':/draft/.test(reason??'')?'publish':'check'};
  else if(['accepted','accepted-deferred','noop','saved','saved-local'].includes(result.kind))attention=null;
  onStatus?.(result,attention);return result;
 }
 async function prefs(value){
  const a=scoped.state().accepted,draftValue=clone(value);
  if(a&&!scoped.state().localScopeDraft)draftValue.pipeline.config=applySharedScope(draftValue.pipeline.config??{},a.contract);
  let draft=coordinator.state().settingsDraft;if(!draft)draft=await coordinator.beginSettingsDraft();
  await coordinator.updateSettingsDraft(draft.id,draftValue);return coordinator.saveSettingsDraft(draft.id);
 }
 async function after(result){
  if(['accepted','accepted-deferred','noop'].includes(result.kind)){const a=scoped.state().accepted,g=getGraph();if(a&&g?.isCurrent()&&probeSchema3Snapshot(a.snapshot,g.createModel).ok){const guard=store.reserveExternal(x=>validateSchema3Snapshot(x));if(guard)try{guard.apply(a.snapshot);}finally{guard.release();}}
   await deliver();}
  return status(result);
 }
 async function transaction(fn,{allowEditing=false,externalReserve=null,allowUnwritable=false}={}){
  if(!allowUnwritable&&!canWrite())return status(held('scope-publication-unavailable'));
  if(isEditing()&&!allowEditing)return status(held('local-settings-editing'));
  const st=store.state();if(st.busy||st.locked||st.unsupported)return status(held('layout-busy'));
  const captured=getEpoch(),editEpoch=getEditEpoch(),graph=getGraph();let reservation=null,external=false;
  const current=()=>(allowUnwritable||canWrite())&&(allowEditing||!isEditing()&&editEpoch===getEditEpoch())&&captured===getEpoch()&&(graph?graph.isCurrent():allowUnwritable);
  const reserve=()=>{if(!current())return false;if(externalReserve){if(!external)external=!!externalReserve();return external;}if(!reservation)reservation=store.reserveExternal(x=>validateSchema3Snapshot(x));return !!reservation;};
  const stop=beginWrite?.()??(()=>{});
  try{return await runExclusive(async()=>{
   try{return await fn(()=>current()&&reserve());}
   catch(error){
    // Scope preparation owns this epoch guard. A note event only invalidates
    // its isolated model; it is not evidence that the durable journal failed.
    // Handle it before lifecycle.run's genuine-error recovery boundary.
    if(error?.message==='scope-prepared-changed')return status(held('scope-prepared-changed'));
    throw error;
   }
  });}finally{stop();reservation?.release();}
 }
 async function prepareComplete(contract){
  const a=scoped.state().accepted,events=getStructure?.()?.events??[];
  const removed=path=>events.some(e=>e.event==='delete'&&(e.path===path||e.folder&&path.startsWith(e.path+'/'))||e.event==='rename'&&(e.oldPath===path||e.folder&&path.startsWith(e.oldPath+'/')));
  const knownFiles=(a?.graphBasis.files??[]).map(f=>f.path).filter(path=>!removed(path));
  return prepareScope(contract,{knownFiles});
 }
 async function localOption(){
  const current=await readEffective(),s=scoped.state(),local=coordinator.state(),draft=s.localScopeDraft;
  const contract=draft?.contract??createScopeContract(local.settingsDraft?.value.pipeline.config??current.pipeline.config);
  const prepared=await prepareComplete(contract),snapshot=scopedCheckpoint(local.layoutDraft?.value??draft?.snapshot??legacyAcceptedLayout()??store.snapshot(),prepared);
  return {id:'local',contract,snapshot,graphBasis:prepared.graphBasis,...(prepared.missingKnownFiles?.length?{blocked:'waiting-note'}:{}),origin:s.accepted?.origin??null};
 }
 // A pure automatic structure intent: no local decision is attached, so an
// unpublished copy may be replaced after explicit review. Anything else stays
// on the conservative review paths.
 function autoStructure(pending){return pending?.record.kind==='scope'&&pending.record.intent==='structure'&&pending.allowGraphTransition===true&&!pending.desiredSettings&&!pending.choice;}
 function localUserWork(){const local=coordinator.state();return !!(local.layoutDraft||local.settingsDraft||local.pendingSave||scoped.state().localScopeDraft);}
 async function unpublishedStructure(pending){
  const scan=await runtime.history.scan({intent:pending.record});
  return {blocked:!!scan.blockers?.length,fingerprint:scan.fingerprint,unpublished:!scan.records.some(r=>r.id===pending.id)};
 }
 // A pure automatic structure intent carries no user decision. Absent from a
 // clean shared scan, it was journaled but never published. When this device
 // holds no user layout/settings draft the automatic continuation may archive
 // that record and publish the current structure over the accepted heads: the
 // same outcome the explicit publication review produces, without ever writing
 // or presenting the unpublished record as published. A local user draft keeps
 // the explicit review, because archiving it would discard real work.
  async function resolveUnpublishedStructure(pending){
   const basis=await unpublishedStructure(pending);
   if(basis.blocked)return status(held('scoped-input-blocked'));
   if(!basis.unpublished)return {unpublished:false};
   if(localUserWork())return status(held('structure-pending-unpublished'));
   return {unpublished:true,fingerprint:basis.fingerprint};
  }
  // The accepted snapshot may carry node structure that no longer exists in the
  // current graph (a heading or note was deleted while no device was awake to
  // publish the change). Reconcile the accepted snapshot against the current
  // graph through the same author used for explicit structural repair: the group
  // count is preserved, so this can only publish node-level repairs and can never
  // drop a whole group. This is derived work, so it is done instead of pinning
  // the user to a manual publication review forever.
  async function repairAcceptedStructure(current){
   const accepted=scoped.state().accepted;if(!accepted)return status(held('scope-join-required'));
   const prepared=await prepareComplete(accepted.contract);
   if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));
   if(same(prepared.graphBasis,accepted.graphBasis))return {kind:'noop'};
   const structural=await scoped.stageLayout(accepted.snapshot,{intent:'structure',graphBasis:prepared.graphBasis,pathChanges:[],allowGraphTransition:true});
   if(structural.kind==='noop')return {kind:'noop'};
   if(structural.kind!=='staged')return status(held(structural.reason??'graph-incompatible'));
   const r=await scoped.publish({canContinue:()=>current()});
   if(['accepted','accepted-deferred'].includes(r.kind)){lastWritten=true;clearStructure?.();}
   return r;
  }
  // A structural layout record journaled before its first shared write is the
  // layout counterpart of the pure scope intent above: derived reconciliation
  // work with no user choice attached. Archiving it is safe only after proving
  // it never reached the log, and a surviving user draft still keeps the
  // explicit review because archiving would discard real work.
  async function continueUnpublishedLayout(current,pending){
   const pure=pending?.record.kind==='layout'&&pending.record.intent==='structure'&&pending.allowGraphTransition===true&&!pending.desiredSettings&&!pending.choice;
   if(!pure)return null;
   const resolved=await resolveUnpublishedStructure(pending);
   if(resolved?.kind==='held')return resolved;
   if(!resolved?.unpublished)return null;
   // The journaled layout record is stale derived work. Archive it, then let the
   // accepted snapshot reconcile against the current graph through the normal
   // layout author: unlike a scope intent, a layout record may itself have been
   // the shape of a pending structural change, so replaying its snapshot would
   // republish the pre-change geometry and fail against the edited graph.
   const fixed=await scoped.archiveUnpublishedStructure({fingerprint:resolved.fingerprint});
   if(fixed.kind!=='archived-unpublished')return status(held(fixed.reason??'structure-pending-review-required'));
   return repairAcceptedStructure(current);
  }
 // Publish the current structure over the accepted heads after a stale derived
 // intent was archived. A surviving local layout draft is reconciled against
 // the current graph and published with it, then cleared: one accepted snapshot.
 async function republishStructure(current,unpublished=null){
  const accepted=scoped.state().accepted;if(!accepted)return status(held('scope-join-required'));
  const draftNow=coordinator.state().layoutDraft,prepared=await prepareComplete(accepted.contract);
  if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));
  // Archive only after the current graph is proven publishable: a held wake
  // keeps the journaled intent intact for the next graph event.
  if(unpublished){
   const archived=await scoped.archiveUnpublishedStructure({fingerprint:unpublished.fingerprint});
   if(archived.kind!=='archived-unpublished')return status(held(archived.reason??'structure-pending-review-required'));
  }
  // The graph may already be back at the accepted basis (undo): the stale intent
  // is simply archived and nothing needs to be published.
  if(same(prepared.graphBasis,accepted.graphBasis)){
   if(!draftNow)return {kind:'noop'};
   const settled=await coordinator.settlePublishedLayoutDraft();if(settled.kind==='held')return status(settled);
   const localDraft=coordinator.state().layoutDraft;if(!localDraft)return {kind:'noop'};
   await scoped.preview();await scoped.stageLayout(localDraft.value);
  }else{
   const snapshot=draftNow?scopedCheckpoint(draftNow.value,prepared):accepted.snapshot;
   const structural=await scoped.stageScope(accepted.contract,{snapshot,graphBasis:prepared.graphBasis,intent:'structure',parents:accepted.heads,origin:accepted.origin,allowGraphTransition:true});
   if(structural.kind!=='staged')return status(held(structural.reason??'graph-incompatible'));
  }
  const r=await scoped.publish({canContinue:()=>current()});
  if(['accepted','accepted-deferred'].includes(r.kind)){lastWritten=true;if(draftNow)await coordinator.clearLayoutDraft(draftNow.id);if(getStructure?.()?.events.length)clearStructure?.();}
  return r;
 }
 async function publishDraft({canContinue=()=>true,reviewed=false,repair=null}={}){
  return transaction(async current=>{
   if(!canContinue())return held('publication-unavailable');
   let state=runtime.session.state(),draft=coordinator.state().layoutDraft;
   if(!scoped.state().accepted)return status(held('scope-join-required'));
   if(scoped.state().localScopeDraft)return status(held('local-scope-draft'));
   if(state.localState?.pendingSave||state.localState?.settingsDraft)return status(held('local-settings-draft'));
    let replaced=false,unpublished=null;const pending=scoped.state().pending;
   // Never write a structural intent that was journaled but never reached the
   // shared log: publishInternal would push a stale record before inspecting,
   // leaving a published ghost and a graph mismatch. Only an explicitly
   // reviewed continuation may archive it and publish the desired state.
    if(autoStructure(pending)){
     if(reviewed){
      const basis=await unpublishedStructure(pending);
      if(basis.blocked)return status(held('scoped-input-blocked'));
      if(basis.unpublished){
       const archived=await scoped.archiveUnpublishedStructure({fingerprint:basis.fingerprint});
       if(archived.kind!=='archived-unpublished')return status(held(archived.reason??'structure-pending-review-required'));
       replaced=true;
      }
     }else{
      const resolved=await resolveUnpublishedStructure(pending);
      if(resolved?.kind==='held')return resolved;
      if(resolved?.unpublished){unpublished=resolved;replaced=true;}
     }
    }
   if(!scoped.state().pending){
    if(replaced)return republishStructure(current,unpublished);
    const settled=await coordinator.settlePublishedLayoutDraft();if(settled.kind==='held')return status(settled);
    draft=coordinator.state().layoutDraft;if(!draft)return {kind:'noop'};
    await scoped.preview();
    await scoped.stageLayout(draft.value);
   }
   const r=await scoped.publish({canContinue:()=>canContinue()&&current(),reviewedUserLayout:reviewed,repair});
   if(['accepted','accepted-deferred'].includes(r.kind)){await coordinator.settlePublishedLayoutDraft();lastWritten=true;}
   return r;
  },{allowEditing:reviewed}).then(after);
 }
  // A layout draft whose geometry already equals the accepted snapshot carries
  // no local decision. Clearing it here keeps a structure acceptance that moved
  // the fingerprint after journaling the draft from leaving a permanent review
  // banner for an identical layout.
  async function dropRedundantLayoutDraft(){
   const local=coordinator.state();
   if(!local.layoutDraft||local.settingsDraft||local.pendingSave)return {kind:'noop'};
   const accepted=scoped.state().accepted;
   if(!accepted)return {kind:'noop'};
   const draft=local.layoutDraft;
   const redundant=same({groups:draft.value.groups,structures:draft.value.structures,revision:draft.value.revision},{groups:accepted.snapshot.groups,structures:accepted.snapshot.structures,revision:accepted.snapshot.revision});
   if(!redundant)return {kind:'held',reason:'layout-draft-review'};
   await coordinator.clearLayoutDraft(draft.id);
   return {kind:'cleared'};
  }
 async function publishStructure(a,prepared,pathChanges,current){
  let structural;
  try{structural=await scoped.stageLayout(a.snapshot,{intent:'structure',graphBasis:prepared.graphBasis,pathChanges,allowGraphTransition:true});}
  catch(e){return status(held(e.message));}
  if(structural.kind==='noop'&&!same(prepared.graphBasis,a.graphBasis)){
   if(!probeSchema3Snapshot(a.snapshot,()=>prepared.createModel()).ok)return status(held('graph-incompatible'));
   structural=await scoped.stageScope(a.contract,{snapshot:a.snapshot,graphBasis:prepared.graphBasis,intent:'structure',parents:a.heads,origin:a.origin,allowGraphTransition:true});
  }
  if(structural.kind==='staged'){const r=await scoped.publish({canContinue:current});if(['accepted','accepted-deferred'].includes(r.kind)){clearStructure?.();lastWritten=true;}return r;}
  return status(held(structural.reason??'graph-incompatible'));
 }
 // A missing file could still be in transit. Only a reviewed path pair
 // substitutes for an observed rename, and only on the same complete history.
 const renameReviews=new WeakMap();
 async function reviewRename(choice){
  const review=choice&&renameReviews.get(choice.token);
  if(choice)renameReviews.delete(choice.token);
  const changed=()=>held('rename-review-changed');
  if(choice&&(!review||!review.paths.includes(choice.path)))return changed();
  const result=await transaction(async current=>{
   const s=scoped.state(),a=s.accepted,local=coordinator.state(),observed=getStructure?.();
   if(attention?.reason!=='waiting-note'||!a||s.pending||s.scopeIntent||s.localScopeDraft||
      local.layoutDraft||local.settingsDraft||local.pendingSave||observed?.pathChanges.length||
      observed?.events.some(e=>['rename','delete'].includes(e.event)))return changed();
   const plan=await scoped.preview();
   if(plan.reason!=='waiting-note'||!plan.retained||!same(plan.retained.map(r=>r.id).sort(),a.recordRefs.map(r=>r.id).sort()))return changed();
   const prepared=await prepareComplete(a.contract),missing=prepared.missingKnownFiles??[];
   const known=new Set(a.graphBasis.files.map(f=>f.path));
   const paths=prepared.graphBasis.files.map(f=>f.path).filter(p=>!known.has(p));
   if(missing.length!==1||!paths.length||!current())return changed();
   const oldPath=missing[0],epoch=getEpoch();
   if(!choice){
    const token=Object.freeze({});
    renameReviews.set(token,{oldPath,paths:[...paths],epoch,basis:prepared.graphBasis,fingerprint:a.fingerprint});
    return {kind:'rename-review',token,oldPath,paths};
   }
   if(oldPath!==review.oldPath||epoch!==review.epoch||a.fingerprint!==review.fingerprint||!same(review.basis,prepared.graphBasis))return changed();
   return publishStructure(a,prepared,[{oldPath,newPath:choice.path,folder:false}],current);
  });
  return choice&&['accepted','accepted-deferred'].includes(result.kind)?after(result):result;
 }
 async function resume({externalReserve=null,allowEditing=false,allowContinue=false}={}){
   if(!canWrite())return held('scope-publication-unavailable');
   return transaction(async current=>{
    let s=scoped.state();const local0=coordinator.state();let local=local0;let plan=await scoped.preview();await trackRevision(plan);
   let recoveredLayout=false;
   if(s.pending?.record.kind==='layout'){
    // A layout record that was journaled but whose acceptance was interrupted
    // by a concurrent graph edit is not a shared-file failure: it is a stale
    // local intent over the accepted snapshot. Finish the local accept when the
    // whole plan is this device's own chain, or recover only the provable local
    // shape (sole head, no peer descendant). Anything wider keeps the explicit
    // publication review path.
    const settled=await scoped.settlePublishedLayout({canContinue:current});
    if(['accepted','accepted-deferred'].includes(settled.kind)){
     if(coordinator.state().layoutDraft)await coordinator.settlePublishedLayoutDraft();
     clearStructure?.();lastWritten=true;return status(settled);
    }
    if(settled.kind!=='held')return status(settled);
    const recovered=await scoped.recoverStructureLayout({canContinue:current});
    if(recovered.kind==='restaged'){s=scoped.state();recoveredLayout=true;}
    else{
     // The layout counterpart of the pure structural intent below: a derived
     // reconciliation record that never reached the shared log is archived and
     // the current structure republished instead of pinning publication review
     // forever. A surviving user draft keeps the explicit review.
     // Only an explicit graph/peer wake may continue the derived intent: a cold
     // reopen must keep the journaled record for the next graph event, exactly
     // like the range-save path.
     const continued=allowContinue?await continueUnpublishedLayout(current,s.pending):null;
     if(continued)return continued;
    }
    // Every non-restaged answer falls through to the pre-1.0.9 pending logic:
    // paired range/layout work and peer descendants keep their explicit review,
    // and only layouts this device can prove are its own are settled above.
   }
   if(s.pending){
    if(['scope-review','layout-review'].includes(plan.kind))return status(held(plan.reason??plan.kind),plan);
    if(s.pending.record.kind==='layout'&&!recoveredLayout)return status(held('publication-review-required'));
    if(s.pending.record.intent==='structure'){
     // A pure intent that never reached the shared log is stale local
     // bookkeeping, not damaged shared input and not refreshable. Ask for the
     // publication review that may archive it; never write it.
      const published=!autoStructure(s.pending)||!!plan.scan?.records?.some(r=>r.id===s.pending.id);
     if(!published){
      const resolved=await resolveUnpublishedStructure(s.pending);
      if(resolved?.kind==='held')return resolved;
      if(resolved?.unpublished)return republishStructure(current,resolved);
     }else{
      if(local.layoutDraft||local.settingsDraft||local.pendingSave||s.localScopeDraft)return status(held('local-layout-draft'));
      const refreshed=await scoped.refreshPublishedStructure({canContinue:current});
      if(!['staged','noop'].includes(refreshed.kind))return status(refreshed);
     }
    }
    const desired=s.pending.desiredSettings,r=await scoped.publish({canContinue:current});
    if(['accepted','accepted-deferred'].includes(r.kind)){if(desired)await prefs(desired);lastWritten=true;}return r;
   }
   if(local.layoutDraft&&!local.settingsDraft&&!local.pendingSave){
    const dropped=await dropRedundantLayoutDraft();
    if(dropped.kind==='held'){const settled=await coordinator.settlePublishedLayoutDraft();if(settled.kind==='held')return status(settled);}
    local=coordinator.state();
   }
   if(plan.kind==='empty'){
    const option=await localOption(),data=await readEffective(),evidence=classifyLocalScopeWork({...origin.state(),draft:!!local.settingsDraft,pending:false});
    const neutral=evidence.kind==='pristine'&&!Object.keys(option.snapshot.groups).length&&same(option.contract.scope,normalizeSharedScope({}));
    let migration;try{migration=await legacyScopeManifest(await legacyHistory.scan());}catch(e){return status(held(e.message));}
    await scoped.stageScope(option.contract,{snapshot:option.snapshot,graphBasis:option.graphBasis,intent:neutral?'bootstrap':'migration',origin:migration,desiredSettings:{settings:data.settings,pipeline:data.pipeline}});
    const r=await scoped.publish({canContinue:current});if(['accepted','accepted-deferred'].includes(r.kind)){lastWritten=true;if(local.layoutDraft)await coordinator.clearLayoutDraft(local.layoutDraft.id);}return r;
   }
   if(s.localScopeDraft)return status(held('local-scope-draft'));
   if(local.layoutDraft||local.settingsDraft)return status(held('local-layout-draft'));
   if(['scope-review','layout-review'].includes(plan.kind))return status(held(plan.reason??plan.kind),plan);
   if(!s.pending&&allowContinue&&s.accepted&&!local.layoutDraft&&!local.settingsDraft&&!local.pendingSave&&!s.localScopeDraft&&!(getStructure?.()?.events?.length)&&['graph-incompatible','graph-incompatible-or-conflict'].includes(plan.reason??'')){
    // A wake with no structure event of its own cannot be publishing user work:
    // the graph mismatch predates this session (a peer or an offline edit). Only
    // then is the accepted snapshot's derived staleness repairable. When the
    // session observed the edit, the normal candidate path below owns the
    // publication and its review on a concurrent second edit.
    const repaired=await repairAcceptedStructure(current);if(repaired)return repaired;
   }
   if(plan.kind!=='candidate'){
    const evidence=getStructure?.(),a=s.accepted,complete=a&&plan.retained&&same(plan.retained.map(r=>r.id).sort(),a.recordRefs.map(r=>r.id).sort());
    if(evidence?.events.length&&a&&complete&&['graph-incompatible','waiting-note','graph-incompatible-or-conflict'].includes(plan.reason)){
     const prepared=await prepareComplete(a.contract);if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));
     return publishStructure(a,prepared,evidence.pathChanges,current);
    }
    return status(held(plan.reason??plan.kind),plan);
   }
   if(!s.accepted){
    const own=await localOption(),evidence=classifyLocalScopeWork({...origin.state(),draft:!!local.settingsDraft||!!local.layoutDraft,pending:false});
    const decision=decideScopeJoin({localWork:evidence,discovery:{verified:true,candidates:1},sharedPlan:plan,localEquivalent:{scope:same(own.contract,plan.selectedScope.contract),layout:same({...own.snapshot,revision:0},{...plan.proposal,revision:0}),noPending:!local.settingsDraft&&!local.layoutDraft}});
    if(decision.kind!=='adopt')return status(held('local-work-review'),{kind:'scope-review'});
   }
   const r=await scoped.receive({canContinue:current});if(['accepted','accepted-deferred'].includes(r.kind))lastWritten=false;if(['accepted','noop'].includes(r.kind)&&current())clearStructure?.();return r;
  },{allowEditing,externalReserve}).then(after);
 }
 return {
  state:()=>scoped.state(),revision:()=>latestRevision,attention:()=>attention,written:()=>lastWritten,
  resume,reviewRename,
  dropRedundantLayoutDraft,
  publisher:{publish:publishDraft},
  async reviewBlocker(preview=null){
   const s=scoped.state();
   if(s.accepted&&s.pending?.record.kind==='layout'&&s.pending.record.intent==='user'){
    // Preview against the graph that owns the pending edit, not the requested
    // expansion. Offer only a complete, coordinate-preserving replacement.
    const plan=await scoped.preview(),prepared=scoped.prepared(s.accepted.contract);
    const probe=prepared&&s.pending.proposal?probeSchema3Snapshot(s.pending.proposal,()=>prepared.createModel()):null;
    const pending=s.pending;
    // A previously confirmed repair may have been interrupted on either
    // side of the write. Ignore only the exact successor in its saved inventory.
    if(pending.repairedFrom&&probe?.ok&&pending.refreshInventory&&plan.scan&&!plan.scan.blockers.length){
     const hash=await syncContentHash(JSON.stringify(clone(pending.record)));
     const own=item=>item.hash===hash&&item.name.split('/').at(-1).startsWith(pending.id+'.'+hash+'.');
     if(same(plan.scan.inventory.filter(item=>!own(item)),pending.refreshInventory))return null;
    }
    const decision=observeLayoutReview({accepted:s.accepted,pending:s.pending,scan:plan.scan,probe});
    if(decision.next==='inspect-groups'&&decision.shared==='written'&&plan.reason==='graph-incompatible'){
     const draft=coordinator.state().layoutDraft;
     const matches=!draft||(draft.baseFingerprint===s.accepted.fingerprint&&same(draft.value.groups,pending.proposal.groups)&&same(draft.value.structures,pending.proposal.structures));
     const repair=matches&&planLayoutRepair(pending.proposal,()=>prepared.createModel());
     if(repair){
      if(preview)preview.repair={...repair,source:pending.id,basis:prepared.graphBasis,fingerprint:plan.scan.fingerprint};
      return null;
     }
    }
    if(decision.next==='inspect-groups'||decision.next==='inspect-history'||decision.next==='inspect-local'||decision.next==='check-layout'){
     const reason=decision.next==='inspect-groups'?'scope-layout-blocked':'scope-history-blocked';
     return status({...held(reason),intentId:s.scopeIntent?.id??null,decision});
    }
   }
   return null;
  },
  async discardIntent(id){
   if(!id||scoped.state().pending?.desiredSettings)return held('scope-decision-pending');
   return runExclusive(()=>scoped.setScopeIntent(null,id));
  },
  async saveWithIntent(value,options,expectedId){
   const s=scoped.state(),contract=createScopeContract(value.pipeline.config);
   if((s.scopeIntent?.id??null)!==expectedId)return held('scope-intent-changed');
   if(s.scopeIntent&&s.accepted&&s.scopeIntent.baseScope!==s.accepted.scopeRef&&!same(s.accepted.contract,contract))
    return status({...held('scope-history-blocked'),intentId:s.scopeIntent.id});
   if(!s.accepted||s.localScopeDraft||(!options.enabled&&!s.pending)){
    if(s.scopeIntent)return held('scope-publication-unavailable');
    return this.saveSettings(value,options);
   }
   if(s.pending?.desiredSettings&&!same(contract,createScopeContract(s.pending.desiredSettings.pipeline.config)))
    return held('scope-decision-pending');
   const changed=!same(contract,s.accepted.contract);
   if(!changed&&!s.scopeIntent)return this.saveSettings(value,options);
   const staged=await runExclusive(()=>scoped.setScopeIntent(changed?contract:null,expectedId));
   if(staged.kind==='held')return staged;
   const id=staged.id??null;
   if(changed&&getGraph()?.hidden)return status({...held('scope-view-hidden'),intentId:id});
   if(changed&&!options.enabled)return status({...held('scope-history-blocked'),intentId:id});
   if(changed){
    const blocked=await this.reviewBlocker();
    if(blocked)return blocked;
   }
   const result=await this.saveSettings(value,options);
   if(id&&result.kind==='saved'&&scoped.state().scopeIntent&&same(scoped.state().accepted.contract,contract)){
    const cleared=await runExclusive(()=>scoped.setScopeIntent(null,id));
    if(cleared.kind==='held')return cleared;
    return result;
   }
   return {...result,intentId:id};
  },
  async saveSettings(value,{enabled=canWrite(),writable=enabled}={}){
   const current=await readEffective(),contract=createScopeContract(value.pipeline.config),prior=createScopeContract(current.pipeline.config);
   // Saving the same scope as the settings file must never leave the accepted
   // shared scope behind: after an interrupted publication the file can already
   // carry the new include while the shared branch still holds the old one, and
   // a click that only writes preferences would silently keep the divergence.
   const accepted=scoped.state().accepted;
   if(same(contract,prior)&&!scoped.state().localScopeDraft&&(!accepted||same(accepted.contract,contract))){const result=await runExclusive(()=>prefs(value));await deliver();return status(result);}
   const pending=scoped.state().pending;
   // A user scope intent that was staged but whose publication lost a race is
   // kept as `pending` (the decision must not be dropped). Before this fix the
   // only exit was a manual review that never appeared for `desiredSettings`
   // intents, so every later Save was rejected with `scope-decision-pending`.
   // Retry the same contract through a fresh transaction: the record may
   // already be written, in which case publish only needs to accept it.
   const resumeStaged=!!(pending&&pending.record.kind==='scope'&&pending.record.intent==='user'&&pending.desiredSettings&&same(createScopeContract(pending.desiredSettings.pipeline?.config??{}),contract));
   if(pending&&!resumeStaged)return status(held(pending.record.kind==='layout'?'publication-review-required':'scope-decision-pending'));
   await origin.mark('scopeEdited');
   if(!resumeStaged&&(!enabled||!scoped.state().accepted)){
    const prepared=await prepareComplete(contract),snapshot=scopedCheckpoint(store.snapshot(),prepared);
    return runExclusive(async()=>{await scoped.saveLocalScopeDraft({contract,snapshot,graphBasis:prepared.graphBasis,settings:value,originalSnapshot:store.snapshot()});await coordinator.stageLayoutDraft(snapshot);const result=await prefs(value);await deliver();return status(result);});
   }
   if(!resumeStaged&&(coordinator.state().layoutDraft||coordinator.state().pendingSave))return status(held('local-layout-draft'));
   if(!resumeStaged&&!writable&&scoped.state().localScopeDraft)return status(held('local-scope-draft'));
   const publishOnce=()=>transaction(async canContinue=>{
    const pendingNow=scoped.state().pending;
    if(pendingNow){
     const sameContract=pendingNow.record.kind==='scope'&&pendingNow.record.intent==='user'&&pendingNow.desiredSettings&&same(createScopeContract(pendingNow.desiredSettings.pipeline?.config??{}),contract);
     if(!sameContract)return status(held(pendingNow.record.kind==='layout'?'publication-review-required':'scope-decision-pending'));
     const r=await scoped.publish({canContinue});if(!['accepted','accepted-deferred'].includes(r.kind))return status(r);
     const saved=await prefs(value);lastWritten=true;await deliver();return status(saved);
    }
    const prepared=await prepareComplete(contract),current=store.snapshot();
    if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));
    const snapshot=scoped.restoreCenters(contract,prepared,current,scopedCheckpoint(current,prepared));
    await scoped.stageScope(contract,{snapshot,graphBasis:prepared.graphBasis,intent:'user',desiredSettings:value,allowGraphTransition:true});
    const r=await scoped.publish({canContinue});if(!['accepted','accepted-deferred'].includes(r.kind))return status(r);
    const saved=await prefs(value);lastWritten=true;await deliver();return status(saved);
   },{allowEditing:true,allowUnwritable:!writable});
   // Note events and the graph epoch can advance while a large scope is being
   // prepared; that guard is transient. Retry from a fresh epoch instead of
   // leaving a permanently unpublishable intent behind. A real external
   // invalidation (a peer or a file change reported by the host) must never be
   // retried: it would publish against stale input, so `externalEpoch` is
   // captured here and a change ends the retry immediately.
   const externalEpoch=getExternalEpoch();
   let last=null;
   for(let attempt=0;attempt<3;attempt++){
    last=await publishOnce();
    if(!(last.kind==='held'&&['scoped-input-changed','scoped-view-changed'].includes(last.reason)))return last;
    if(getExternalEpoch()!==externalEpoch)break;
    await new Promise(resolve=>setTimeout(resolve,200));
   }
   if(!(last.kind==='held'&&['scoped-input-changed','scoped-view-changed'].includes(last.reason)))return last;
   if(getExternalEpoch()===externalEpoch)last=await publishOnce();
   // An external input change is transient by nature: the host echoes a vault
   // event (a note autosave, a sync client delivering a record) that landed while
   // this save was inside its own I/O. The staged intent is retained and the
   // normal wake path resumes it, so throwing here only teaches the user to click
   // Save twice for work that is already durable locally. Defer instead: keep the
   // local intent, report `updating`, and let the queue finish the publication.
   // A persistent view/interrupt race stays `held` — a scope that never publishes
   // must keep asking for review instead of silently changing the shared decision.
   const staged=scoped.state().pending;
   if(last?.kind==='held'&&last.reason==='scoped-input-changed'&&staged?.record?.kind==='scope'&&staged.record.intent==='user'){
    return status({kind:'saved-deferred',reason:last.reason,deferred:true,attention:{kind:'updating',reason:last.reason,action:null}});
   }
   return last;
  },
  async restoreLocal(option){
   if(coordinator.state().pendingSave||scoped.state().pending)return held('local-action-pending');
   const p=await prepareComplete(option.contract);if(p.missingKnownFiles?.length||!probeSchema3Snapshot(option.snapshot,()=>p.createModel()).ok)return held('graph-incompatible');
   await origin.mark('restored');
   return runExclusive(async()=>{
    const before=await readEffective(),local=coordinator.state();
    await scoped.archiveLocalWork({local,snapshot:store.snapshot(),contract:scoped.state().accepted?.contract,graphBasis:scoped.state().accepted?.graphBasis});
    const value={settings:before.settings,pipeline:{...before.pipeline,config:applySharedScope(before.pipeline.config,option.contract)}};
    await scoped.saveLocalScopeDraft({contract:option.contract,snapshot:option.snapshot,graphBasis:p.graphBasis,settings:value,originalSnapshot:store.snapshot()});
    await coordinator.stageLayoutDraft(option.snapshot);await prefs(value);await deliver();return status({kind:'restored-local'});
   });
  },
  async review(){const plan=await scoped.preview();await trackRevision(plan);if(!['scope-review','layout-review'].includes(plan.kind))return scoped.review({localOption:await localOption()});return scoped.review();},
  async confirm(token,choice){
   return transaction(async canContinue=>{
    const local=coordinator.state();await scoped.archiveLocalWork({local,scopeDraft:scoped.state().localScopeDraft??null,snapshot:store.snapshot()});
    const r=await scoped.confirmScope(token,choice,{canContinue});
    if(['accepted','accepted-deferred'].includes(r.kind)){if(local.layoutDraft)await coordinator.clearLayoutDraft(local.layoutDraft.id);if(local.settingsDraft)await prefs(local.settingsDraft.value);lastWritten=true;await deliver();}
    return status(r);
   },{allowEditing:true}).then(after);
  },
  async graphReady(){
   const a=scoped.state().accepted,local=coordinator.state(),legacy=legacyAcceptedLayout(),target=local.layoutDraft?.value??a?.snapshot??legacy;
   // Restore verified geometry before discovery: old-client work or a conflict
   // can hold resume without making the saved layout obsolete.
   if(!target)return canWrite()?resume({allowContinue:true}):{kind:'noop'};const g=getGraph();if(!g?.isCurrent()||!probeSchema3Snapshot(target,g.createModel).ok)return canWrite()&&!local.layoutDraft?resume({allowContinue:true}):held('graph-incompatible');
   const reserved=store.reserveExternal(x=>validateSchema3Snapshot(x));if(!reserved)return held('layout-busy');try{reserved.apply(target);}finally{reserved.release();}
   return canWrite()?resume({allowContinue:true}):{kind:'projected-local'};
  },
  async retryPending(){return resume({allowEditing:true,allowContinue:true});}
 };
}
