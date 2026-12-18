// Read-only presentation classification. No scanning, consent or persistence here.
import {reviewSchema3Conflict} from './conflict-resolution-prototype.mjs';
const attention=(kind,reason,action='recover')=>({kind,reason,action});
export function classifySyncPlan(plan,{records,vault,revision=0}={}){
 const index=plan.index;
 if(index.issues.length||index.quarantined.length)return attention('damaged','shared-input-blocked');
 if(index.pending.length)return attention('waiting','missing-predecessor','check');
 if(plan.decisions.some(d=>d.status==='incompatible'))return attention('notes','graph-incompatible','check');
 if(plan.decisions.some(d=>d.status==='conflict')){
  try{reviewSchema3Conflict(records,{vault,revision});}
  catch(error){return attention(/budget/.test(error.message)?'conflictLimit':'damaged',error.message);}
  return attention('conflict','shared-conflict-review-required','conflict');
 }
 return null;
}
export function classifySyncReason(reason){
 if(!reason)return null;
 if(/unknown-file|unverified|own-truncated|invalid|quarantine|damaged|accepted-record|shared-input-blocked|attempt-conflict|id-conflict|cancelled-record/.test(reason))return attention('damaged',reason);
 if(/resolution-(choice|parent)-budget/.test(reason))return attention('conflictLimit',reason);
 if(/graph-incompatible|resolution-graph|waiting-note/.test(reason))return attention('notes',reason,'check');
 if(/budget|capacity|quota/.test(reason))return attention('paused',reason);
 if(/unresolved|predecessor|missing-parent|shared-scan-unavailable|attempt-file-changed|shared-scan-changed|shared-candidate-blocked/.test(reason))return attention('waiting',reason,'check');
 return null;
}
export function deriveSyncAttention(state,shared=null){
 const s=state.session;
 if(state.saveError)return attention('unsaved',state.saveError);
 if(state.privateBudget?.paused&&!state.privateBudget?.hard)return attention('capacity','private-storage-budget');
 if(state.error||s?.faulted||state.status==='recovery-required')return attention('recovery',state.error??state.recoveryReason??'recovery-required');
 if(state.rotationPending)return attention('rotation','rotation-review-required');
 if(state.selectionPending)return attention('selection','selection-review-required');
 if(state.status==='disabled'||state.status?.startsWith('local-')||!s?.initialized)return null;
 if(s.attemptConflict)return attention('damaged','attempt-conflict-review');
 if(shared&&['damaged','conflictLimit','notes','waiting','paused'].includes(shared.kind))return shared;
 if(s.pending?.mode==='resolution'&&s.localState?.layoutDraft)return attention('conflictDraft','local-layout-review-required');
 if(s.pending?.mode==='resolution')return attention('conflictPending','conflict-confirmation-required','conflict');
 if(s.localState?.layoutDraft&&(state.publication?.armed===false||shared?.kind==='conflict'))return attention('draftReview','local-layout-review-required','publish');
 if(shared)return shared;
 if(state.externalPending)return attention('settings','external-settings-review-required');
 return null;
}
