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
 const reconciled=model.reconcile(clone(raw)),result=empty(raw.revision);
 for(const [group,record]of Object.entries(reconciled.groups)){const next={...result,groups:{...result.groups,[group]:record},structures:{...result.structures,...(record.note&&reconciled.structures[record.note]?{[record.note]:reconciled.structures[record.note]}:{})}};
  if(probeSchema3Snapshot(next,()=>prepared.createModel()).ok){result.groups=next.groups;result.structures=next.structures;}}
 return result;
}
export function createScopeHostBridge({runtime,origin,store,coordinator,readEffective,prepareScope,getEpoch,getGraph,canWrite,isEditing,getEditEpoch=()=>0,runExclusive,beginWrite,deliver,legacyHistory,onStatus,getStructure,clearStructure}){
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
 async function unpublishedStructure(pending){
  const scan=await runtime.history.scan({intent:pending.record});
  return {blocked:!!scan.blockers?.length,fingerprint:scan.fingerprint,unpublished:!scan.records.some(r=>r.id===pending.id)};
 }
 async function publishDraft({canContinue=()=>true,reviewed=false}={}){
  return transaction(async current=>{
   if(!canContinue())return held('publication-unavailable');
   let state=runtime.session.state(),draft=coordinator.state().layoutDraft;
   if(!scoped.state().accepted)return status(held('scope-join-required'));
   if(scoped.state().localScopeDraft)return status(held('local-scope-draft'));
   if(state.localState?.pendingSave||state.localState?.settingsDraft)return status(held('local-settings-draft'));
   let replaced=false;const pending=scoped.state().pending;
   // Never write a structural intent that was journaled but never reached the
   // shared log: publishInternal would push a stale record before inspecting,
   // leaving a published ghost and a graph mismatch. Only an explicitly
   // reviewed continuation may archive it and publish the desired state.
   if(autoStructure(pending)){
    const basis=await unpublishedStructure(pending);
    if(basis.blocked)return status(held('scoped-input-blocked'));
    if(basis.unpublished){
     if(!reviewed)return status(held('structure-pending-unpublished'));
     const archived=await scoped.archiveUnpublishedStructure({fingerprint:basis.fingerprint});
     if(archived.kind!=='archived-unpublished')return status(held(archived.reason??'structure-pending-review-required'));
     replaced=true;
    }
   }
   if(!scoped.state().pending){
    if(replaced){
     // The published successor carries the current structure. A surviving
     // local draft is reconciled against the current graph and published with
     // it, then the stale draft record is cleared: one accepted snapshot.
     const accepted=scoped.state().accepted,draftNow=coordinator.state().layoutDraft;
     if(!accepted)return status(held('scope-join-required'));
     const prepared=await prepareComplete(accepted.contract);if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));
     // The graph may already be back at the accepted basis (undo): the stale
     // intent is simply archived and nothing needs to be published.
     if(same(prepared.graphBasis,accepted.graphBasis)){
      if(!draftNow)return {kind:'noop'};
      const settled=await coordinator.settlePublishedLayoutDraft();if(settled.kind==='held')return status(settled);
      const localDraft=coordinator.state().layoutDraft;if(!localDraft)return {kind:'noop'};
      await scoped.preview();await scoped.stageLayout(localDraft.value);
     } else {
      const snapshot=draftNow?scopedCheckpoint(draftNow.value,prepared):accepted.snapshot;
      const structural=await scoped.stageScope(accepted.contract,{snapshot,graphBasis:prepared.graphBasis,intent:'structure',parents:accepted.heads,origin:accepted.origin,allowGraphTransition:true});
      if(structural.kind!=='staged')return status(held(structural.reason??'graph-incompatible'));
     }
     const r=await scoped.publish({canContinue:()=>canContinue()&&current()});
     if(['accepted','accepted-deferred'].includes(r.kind)){
      lastWritten=true;if(draftNow)await coordinator.clearLayoutDraft(draftNow.id);
      if(getStructure?.()?.events.length)clearStructure?.();
     }
     return r;
    }
    const settled=await coordinator.settlePublishedLayoutDraft();if(settled.kind==='held')return status(settled);
    draft=coordinator.state().layoutDraft;if(!draft)return {kind:'noop'};
    await scoped.preview();
    await scoped.stageLayout(draft.value);
   }
   const r=await scoped.publish({canContinue:()=>canContinue()&&current()});
   if(['accepted','accepted-deferred'].includes(r.kind)){await coordinator.settlePublishedLayoutDraft();lastWritten=true;}
   return r;
  }).then(after);
 }
 async function resume({externalReserve=null,allowEditing=false}={}){
  if(!canWrite())return held('scope-publication-unavailable');
  return transaction(async current=>{
   let s=scoped.state();const local=coordinator.state();let plan=await scoped.preview();await trackRevision(plan);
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
     if(!published)return status(held('structure-pending-unpublished'));
     if(local.layoutDraft||local.settingsDraft||local.pendingSave||s.localScopeDraft)return status(held('local-layout-draft'));
     const refreshed=await scoped.refreshPublishedStructure({canContinue:current});
     if(!['staged','noop'].includes(refreshed.kind))return status(refreshed);
    }
    const desired=s.pending.desiredSettings,r=await scoped.publish({canContinue:current});
    if(['accepted','accepted-deferred'].includes(r.kind)){if(desired)await prefs(desired);lastWritten=true;}return r;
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
   if(plan.kind!=='candidate'){
    const evidence=getStructure?.(),a=s.accepted,complete=a&&plan.retained&&same(plan.retained.map(r=>r.id).sort(),a.recordRefs.map(r=>r.id).sort());
    if(evidence?.events.length&&a&&complete&&['graph-incompatible','waiting-note','graph-incompatible-or-conflict'].includes(plan.reason)){
     const prepared=await prepareComplete(a.contract);if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));let structural;
     try{structural=await scoped.stageLayout(a.snapshot,{intent:'structure',graphBasis:prepared.graphBasis,pathChanges:evidence.pathChanges,allowGraphTransition:true});}
     catch(e){return status(held(e.message));}
     if(structural.kind==='noop'&&!same(prepared.graphBasis,a.graphBasis)){
      if(!probeSchema3Snapshot(a.snapshot,()=>prepared.createModel()).ok)return status(held('graph-incompatible'));
      structural=await scoped.stageScope(a.contract,{snapshot:a.snapshot,graphBasis:prepared.graphBasis,intent:'structure',parents:a.heads,origin:a.origin,allowGraphTransition:true});
     }
     if(structural.kind==='staged'){const r=await scoped.publish({canContinue:current});if(['accepted','accepted-deferred'].includes(r.kind)){clearStructure?.();lastWritten=true;}return r;}
     return status(held(structural.reason??'graph-incompatible'));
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
  resume,
  publisher:{publish:publishDraft},
  async saveSettings(value,{enabled=canWrite(),writable=enabled}={}){
   const current=await readEffective(),contract=createScopeContract(value.pipeline.config),prior=createScopeContract(current.pipeline.config);
   if(same(contract,prior)&&!scoped.state().localScopeDraft){const result=await runExclusive(()=>prefs(value));await deliver();return status(result);}
   const pending=scoped.state().pending;
   if(pending)return status(held(pending.record.kind==='layout'?'publication-review-required':'scope-decision-pending'));
   await origin.mark('scopeEdited');
   if(!enabled||!scoped.state().accepted){
    const prepared=await prepareComplete(contract),snapshot=scopedCheckpoint(store.snapshot(),prepared);
    return runExclusive(async()=>{await scoped.saveLocalScopeDraft({contract,snapshot,graphBasis:prepared.graphBasis,settings:value,originalSnapshot:store.snapshot()});await coordinator.stageLayoutDraft(snapshot);const result=await prefs(value);await deliver();return status(result);});
   }
   if(coordinator.state().layoutDraft||coordinator.state().pendingSave)return status(held('local-layout-draft'));
   if(!writable&&scoped.state().localScopeDraft)return status(held('local-scope-draft'));
   return transaction(async canContinue=>{
    const prepared=await prepareComplete(contract),snapshot=scopedCheckpoint(store.snapshot(),prepared);
    if(prepared.missingKnownFiles?.length)return status(held('waiting-note'));
    await scoped.stageScope(contract,{snapshot,graphBasis:prepared.graphBasis,intent:'user',desiredSettings:value,allowGraphTransition:true});
    const r=await scoped.publish({canContinue});if(!['accepted','accepted-deferred'].includes(r.kind))return status(r);
    const saved=await prefs(value);lastWritten=true;await deliver();return status(saved);
   },{allowEditing:true,allowUnwritable:!writable});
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
   if(!target)return canWrite()?resume():{kind:'noop'};const g=getGraph();if(!g?.isCurrent()||!probeSchema3Snapshot(target,g.createModel).ok)return canWrite()&&!local.layoutDraft?resume():held('graph-incompatible');
   const reserved=store.reserveExternal(x=>validateSchema3Snapshot(x));if(!reserved)return held('layout-busy');try{reserved.apply(target);}finally{reserved.release();}
   return canWrite()?resume():{kind:'projected-local'};
  },
  async retryPending(){return resume({allowEditing:true});}
 };
}
