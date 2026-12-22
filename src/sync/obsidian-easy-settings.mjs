import {preserveSettingsViewport} from './settings-viewport.mjs';
import {openHostScopeReview} from './obsidian-scope-review.mjs';
import {installDialogDismiss} from './dialog-dismiss.mjs';
import {paintSyncStatus} from './sync-status-tone.mjs';
import {openHostConflictReview} from './obsidian-conflict-controller.mjs';
// SYNC-UX-A3: simplified normal-area sync settings driven by host.easySyncState().
// One switch, one status sentence, at most one primary action, and a collapsed
// advanced area that reuses the existing full capability panel. Persistent
// actions still go through the reviewed host APIs; nothing here changes
// acceptance state directly.
import {mountObsidianSyncSettings} from './obsidian-sync-settings.mjs';
import {openObsidianOnboardingReview} from './obsidian-onboarding-review.mjs';
import {openObsidianConflictReview,renderObsidianLayoutPreview} from './obsidian-conflict-review.mjs';

export function layoutMismatch(attention){
 return attention?.kind==='notes'&&['geometry-or-structure','missing-group','identity-context'].includes(attention.reason);
}

// Map the orchestration phase + host state to one status key and one action.
export function describeEasySync(easy,state){
 const phase=easy?.phase??'idle',reason=easy?.reason??null,s=state?.session;
 const conflict=!state?.attention&&(s?.pending?.mode==='resolution'||/conflict/.test(reason??''));
 if(state?.attention?.kind==='draftReview'&&state.attention.reason==='local-settings-editing'&&phase==='active')return {status:'editing',action:null};
 // A lifecycle recovery is retryable without a restart; a host-level error that
 // never reaches the connection (scope origin, registry) still needs diagnostics.
 const retryable=state?.attention?.kind==='recovery'&&!state.error&&!!state.recoveryReason;
 if(state?.attention&&!['off','idle','preparing','joining','selecting','review-required'].includes(phase))return {status:state.attention.kind,action:retryable?'retry':state.attention.action};
 // A restored/off-period draft leaves the existing publisher queue unarmed.
 // Surface its review action without arming or resuming publication from UI state.
 const draftReview=!!(s?.localState?.layoutDraft||state?.scopeState?.pending?.record.kind==='layout')&&(/publication-review-required|local-layout-review-required/.test(reason??'')||
  (state?.publication?.armed===false&&!state.publication.closed));
 switch(phase){
  case 'idle':return {status:'idle',guidance:true,action:null};
  case 'off':return {status:'off',action:null};
  case 'preparing':return {status:'preparing',guidance:true,action:null};
  case 'joining':return {status:'joining',action:null};
  case 'awaiting-transfer':return {status:'awaitingTransfer',guidance:true,action:'check'};
  case 'selecting':return {status:'selecting',action:'select'};
  case 'review-required':return reason==='legacy-read-only'?{status:'legacy',action:'readonly'}:{status:'different',action:'review'};
  case 'paused':return {status:'paused',action:'recover'};
  case 'active':
   if(conflict)return {status:'conflict',action:'conflict'};
   if(draftReview)return {status:'draftReview',action:'publish'};
   if(reason==='waiting')return {status:'waiting',action:'check'};
   if(reason==='draft-pending')return {status:'draft',action:'check'};
   if(reason==='written')return {status:'written',action:'check'};
   if(reason==='awaiting-transfer')return {status:'awaitingTransfer',guidance:true,action:'check'};
   return {status:'clean',action:'check'};
  default:return {status:'paused',action:'recover'};
 }
}

export function mountObsidianEasySettings({container,app,host,Modal,t,onCheck=()=>host.receive(),onExport,setIcon}={}){
 const doc=container.ownerDocument,section=doc.createElement('section');
 section.className='kg-easy-sync kg-settings-section';
 container.append(section);
 let checkFeedback=null,checkedReason=null;
 let closed=false,busy=false,active=null,tail=Promise.resolve(),lastError=null,advanced=null,advancedPanel=null,advancedMounted=false,cancelSaveReview=null;
 const text=(parent,tag,value)=>{const el=doc.createElement(tag);el.textContent=value;parent.append(el);if(tag==='summary'){const paint=()=>el.setAttribute('aria-expanded',String(parent.open));parent.addEventListener('toggle',paint);paint();}return el;};
 function run(action){if(closed||busy||active)return Promise.resolve();busy=true;lastError=null;
  checkFeedback=action===actions.check?'checking':null;render();
  const work=tail.catch(()=>{}).then(action).then(r=>r,error=>{lastError=String(error?.message??error);return {kind:'error'};}).finally(()=>{busy=false;if(!closed)render();});
  tail=work;return work;}
 function closedModal(){host.dismissNotice?.();active=null;if(!closed)render();}
 async function modalAction(action){if(closed)return;try{return await action();}catch(error){lastError=String(error?.message??error);return {kind:'error'};}}
 function simpleReview({title,intro,choices,draw,onConfirm,onCancel,requireSelection=false,confirmLabel='sync.confirm',onResult=()=>{}}){
  class ConfirmModal extends Modal{
   close(){if(this.committing){this.closeRequested=true;return;}super.close();}
   onOpen(){installDialogDismiss(this,{label:t('sync.dialog.close'),isBusy:()=>!!this.committing});this.modalEl.style.width='min(760px, calc(100vw - 24px))';this.contentEl.style.cssText='max-height:80vh;overflow-y:auto;';text(this.contentEl,'h2',t(title));text(this.contentEl,'p',t(intro));draw?.(this.contentEl);let selected=null;
    const actions=doc.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:12px;margin-top:16px;';this.contentEl.append(actions);
    if(choices)for(const choice of choices){const b=text(actions,'button',t(choice.label));b.type='button';b.dataset.syncChoice=choice.id;b.addEventListener('click',()=>{selected=choice.id;for(const x of actions.querySelectorAll('[data-sync-choice]'))x.setAttribute('aria-pressed',String(x===b));confirm.disabled=false;});}
    const cancel=text(actions,'button',t('sync.cancel'));cancel.type='button';cancel.dataset.syncCancel='true';cancel.addEventListener('click',()=>{if(!this.committing)this.close();});
    const confirm=text(actions,'button',t(confirmLabel));confirm.type='button';confirm.dataset.syncConfirm='true';confirm.disabled=!!choices||requireSelection;
    confirm.addEventListener('click',async()=>{if(this.committing||confirm.disabled)return;this.committing=true;this.committed=true;for(const b of actions.querySelectorAll('button'))b.disabled=true;try{this.result=await modalAction(()=>onConfirm(selected));}finally{this.committing=false;this.kgDismiss?.finish();this.close();}});}
   onClose(){if(!this.committed)onCancel?.();this.contentEl.empty();closedModal();onResult(this.result??{kind:'cancelled'});}
  }
  active=new ConfirmModal(app);active.open();render();return active;
 }
 function layouts(parent,snapshot){if(!snapshot)return;for(const [group,record]of Object.entries(snapshot.groups))renderObsidianLayoutPreview(parent,{group,value:{record,structures:snapshot.structures}},t);}
 async function renameReview(){
  const review=await host.previewRename();
  if(closed)return;
  if(review.kind!=='rename-review'){lastError=t('sync.rename.wait');return;}
  let select;
  return simpleReview({title:'sync.rename.title',requireSelection:true,intro:'sync.rename.help',draw:el=>{
   text(el,'p',t('sync.rename.old')+' '+review.oldPath);
   const label=text(el,'label',t('sync.rename.new'));
   select=text(label,'select','');
   select.style.maxWidth='100%';
   text(select,'option',t('sync.rename.choose')).value='';
   for(const path of review.paths)text(select,'option',path).value=path;
   select.addEventListener('change',()=>{el.querySelector('[data-sync-confirm]').disabled=!select.value;});
  },onConfirm:async()=>{
   if(!select.value)return;
   const result=await host.confirmRename(review.token,select.value);
   if(result.kind==='held')lastError=t('sync.rename.wait');
   return result;
  }});
 }
 async function joinReview(){const review=await host.previewJoin();if(closed){if(review.token)host.discardJoin(review.token);return {kind:'held',reason:'settings-closed'};}if(review.kind!=='join-preview')return review;
  active=openObsidianOnboardingReview({app,Modal,t:(key,...args)=>t(key==='receive.joinPreserve'?'sync.joinPreserve':key,...args),review,onConfirm:choice=>modalAction(()=>host.confirmJoin(review.token,choice)),onCancel:()=>host.discardJoin(review.token),onClosed:closedModal});render();return review;}
 async function conflictReview(){const opened=await openHostConflictReview({host,app,Modal,t,onClosed:closedModal,onResult:()=>{if(!closed)render();}});
  if(closed){opened.modal?.close();return {kind:'held',reason:'settings-closed'};}active=opened.modal;if(!closed)render();return opened.review;}

 async function scopeReview(){const opened=await openHostScopeReview({host,app,Modal,t,onClosed:closedModal});if(closed){opened.modal?.close();return {kind:'held',reason:'settings-closed'};}active=opened.modal;render();return opened.review;}
 async function restoreReview(onResult=()=>{},isCurrent=()=>true){const review=await host.previewPublication();if(closed||!isCurrent()){if(review.token)host.discardReview(review.token);return {kind:'held',reason:'settings-closed'};}if(review.kind!=='publication-review')return review;
  return simpleReview({title:'sync.restoreTitle',intro:review.repair?'sync.repairEffect':review.retryRepair?'sync.retryRepairEffect':review.competition?'sync.competitionEffect':'sync.restoreEffect',confirmLabel:review.competition?'sync.keepBoth':'sync.confirm',draw:el=>{if(review.repair){text(el,'h3',t('sync.repairPreview')+' ('+review.repair.affected.length+')');layouts(el,review.repair.target);}if(review.pendingUnpublished)text(el,'p',t('sync.structurePendingNote'));if(review.pending){text(el,'h3',t('sync.restorePending'));layouts(el,review.pending.proposal);}if(review.draft&&!review.repair){text(el,'h3',t('sync.restoreDraft'));layouts(el,review.draft.value);}if(review.shared){text(el,'h3',t('sync.sharedLayout'));layouts(el,review.shared);}},onConfirm:()=>host.confirmPublication(review.token),onCancel:()=>host.discardReview(review.token),onResult});}
 async function reviewForSave({isCurrent=()=>true}={}){
  if(closed||!isCurrent())return {kind:'cancelled'};
  if(busy||active)return {kind:'held',reason:'review-already-open'};
  busy=true;let cancelled=false;cancelSaveReview=()=>{cancelled=true;active?.close();};render();
  try{return await new Promise((resolve,reject)=>{
   restoreReview(resolve,()=>!cancelled&&isCurrent()).then(opened=>{
    if(cancelled||closed||!isCurrent()){active?.close();resolve({kind:'cancelled'});}
    else if(opened!==active)resolve(opened);
   },reject);
  });}finally{cancelSaveReview=null;busy=false;if(!closed)render();}
 }
 async function selectCandidate(){const candidates=host.easySyncState().candidates??[];if(!candidates.length)return {kind:'held',reason:'no-candidates'};
  return simpleReview({title:'sync.selectTitle',intro:'sync.selectEffect',choices:candidates.map(c=>({id:c.vault+'|'+c.transport,label:c.vault.slice(0,8)+'…'+(c.transport==='v2'?' · '+t('sync.readOnly'):'')})),
   onCancel:()=>{},onConfirm:async id=>{const [vault,transport]=id.split('|');const preview=await host.previewSelection({action:'join',vault,transport});if(preview.kind!=='selection-preview')return preview;return host.confirmSelection(preview.token);}});}
 function openAdvanced(){advanced?.setAttribute('open','');advanced?.scrollIntoView({block:'nearest'});advancedPanel?.openGroup(['damaged','conflictLimit','notes','waiting','unsaved'].includes(host.state().attention?.kind)?'diagnostics':'recovery');return {kind:'advanced-opened'};}
 async function checkLayout(){
  try{
   const result=await onCheck();
   const attention=host.state().attention;
   checkedReason=attention?.reason;
   const unavailable=['graph-unavailable','graph-not-ready','graph-changed','view-hidden','receiver-closed','layout-editing'].includes(result?.reason);
   checkFeedback=unavailable?'unavailable':result?.kind==='error'?'failed':
    layoutMismatch(attention)?'blocked':result?.kind==='held'?'held':'checked';
   return result;
  }catch(error){checkFeedback=null;throw error;}
 }
 const actions={scope:scopeReview,check:checkLayout,select:selectCandidate,review:joinReview,conflict:conflictReview,publish:()=>restoreReview(),recover:openAdvanced,readonly:openAdvanced,retry:()=>host.retrySync()};
 // Normal area rebuilds on every render; the advanced panel mounts once and persists.
 const heading=doc.createElement('h3');heading.className='kg-settings-heading';const icon=doc.createElement('span');icon.className='kg-settings-icon';icon.setAttribute('aria-hidden','true');heading.append(icon);setIcon?.(icon,'refresh-cw');const headingText=doc.createElement('span');heading.append(headingText);section.append(heading);
 const card=doc.createElement('div');card.className='kg-settings-card';section.append(card);
 const normal=doc.createElement('div');normal.className='kg-easy-normal';card.append(normal);
 advanced=doc.createElement('details');advanced.className='kg-easy-advanced';advanced.dataset.easyAdvanced='true';advanced.classList.add('kg-easy-advanced');
 text(advanced,'summary',t('sync.easy.advanced'));
 const advancedBody=text(advanced,'div','');card.append(advanced);
 advancedPanel=mountObsidianSyncSettings({container:advancedBody,app,host,Modal,t,onCheck,onExport});
 const normalDetails=new Map();
 function render(){return preserveSettingsViewport(section,renderContent);}
 function renderContent(){if(closed)return;
  const focus=doc.activeElement,focusKey=normal.contains(focus)?(focus.dataset.easyToggle!==undefined?'[data-easy-toggle]':focus.dataset.easyAction?'[data-easy-action="'+focus.dataset.easyAction+'"]':null):null;
  for(const el of normal.querySelectorAll('[data-easy-detail]'))normalDetails.set(el.dataset.easyDetail,el.open);
  normal.replaceChildren();
  advanced.querySelector('summary').textContent=t('sync.easy.advanced');
  const easy=host.easySyncState(),state=host.state(),view=describeEasySync(easy,state);
  headingText.textContent=t('sync.easy.title');
  // Toggle row: an Obsidian-style switch. First activation reads "Turn on layout sync".
  const row=text(normal,'div','');row.className='kg-easy-row';
  const label=text(row,'label',t(easy.authorization.authorized?'sync.easy.toggle':'sync.easy.toggleFirst'));label.className='kg-easy-label';
  const toggle=doc.createElement('input');toggle.type='checkbox';toggle.className='kg-easy-toggle';toggle.dataset.easyToggle='true';toggle.setAttribute('role','switch');
  toggle.checked=!!easy.authorization.enabled;toggle.disabled=busy||!!active;label.prepend(toggle);
  toggle.addEventListener('change',()=>{const on=toggle.checked;void run(async()=>{const result=await(on?host.startEasySync():host.stopEasySync());if(on&&host.state().attention?.action==='scope'&&host.shouldAutoOpenNotice?.()!==false)await scopeReview();return result;});});
  const mismatch=view.status==='notes'&&layoutMismatch(state.attention);
  const banner=text(normal,'p',t(mismatch?'sync.outline.status':'sync.easy.status.'+view.status));banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');banner.dataset.easyStatus=view.status;banner.className='kg-easy-status';paintSyncStatus(banner,view.status);
  if(lastError){const e=text(normal,'p',lastError);e.className='kg-easy-error';}
  if(mismatch){
   const steps=text(normal,'div','');steps.dataset.outlineHelp='true';steps.className='kg-easy-help';
   const missing=state.attention?.reason==='missing-group';
   const groups=missing?host.missingLayoutGroups?.()??[]:[];
   const paths=groups.length?groups:host.changedOutlinePaths?.()??[];
   if(paths.length){
    text(steps,'p',t(groups.length?'sync.outline.groups':'sync.outline.changed'));
    const list=text(steps,'ul','');list.style.overflowWrap='anywhere';
    for(const path of paths.slice(0,5))text(list,'li',path);
   }
   text(steps,'p',t(missing?'sync.outline.missing':'sync.outline.help'));
  }else if(host.supportsScopeSync){const help=text(normal,'p',t('sync.scope.syncHelp'));help.className='kg-easy-help';}
  // Technical reason goes in details, never the normal sentence.
  const detailReason=view.status==='editing'?'local-settings-editing':state.attention?.reason??easy.reason;
  if(detailReason){const details=text(normal,'details','');details.dataset.easyDetail='reason';details.open=normalDetails.get('reason')??false;text(details,'summary',t('sync.easy.reason'));const p=text(details,'p',detailReason);p.className='kg-easy-detail-text';}
  // First-run guidance while preparing or waiting for transfer.
  if(view.guidance){const note=text(normal,'p',t('sync.easy.guidance'));note.className='kg-easy-help';}
  // At most one primary action.
  if(view.action){const actionsRow=text(normal,'div','');actionsRow.className='kg-easy-actions';
   const b=text(actionsRow,'button',t('sync.easy.action.'+view.action));b.type='button';b.dataset.easyAction=view.action;b.disabled=busy||!!active;b.className='kg-settings-button';
   b.addEventListener('click',()=>void run(actions[view.action]));}
  if(checkFeedback!=='checking'&&checkedReason!==state.attention?.reason)checkFeedback=null;
  if(view.action==='check'&&checkFeedback){
   const feedback=text(normal,'p',t('sync.check.'+checkFeedback));
   feedback.setAttribute('role','status');feedback.dataset.checkFeedback=checkFeedback;
  }
  if(detailReason==='waiting-note'&&view.status==='notes'&&host.previewRename){
   const review=text(normal,'button',t('sync.rename.title'));
   review.type='button';review.disabled=busy||!!active;
   review.addEventListener('click',()=>void run(renameReview));
  }
  // Current shared layout id is detail, not a normal-area decision.
  if(state.selected){const details=text(normal,'details','');details.dataset.easyDetail='current';details.open=normalDetails.get('current')??false;text(details,'summary',t('sync.easy.current'));const p=text(details,'p',state.selected.vault+(state.selected.transport==='v2'?' · '+t('sync.readOnly'):''));p.className='kg-easy-detail-text';}
  const nextFocus=focusKey?normal.querySelector(focusKey):null;if(nextFocus&&!nextFocus.disabled)nextFocus.focus({preventScroll:true});
 }
 const unsubscribe=host.subscribe(()=>render());render();
 return {render,reviewForSave,cancelSaveReview:()=>cancelSaveReview?.(),openAttention(){
  if(!normal.querySelector('[data-outline-help]'))return openAdvanced();
  normal.scrollIntoView({block:'start'});
  return {kind:'outline-help'};
 },state:()=>({busy,reviewOpen:!!active,lastError,status:section.querySelector('[data-easy-status]')?.dataset.easyStatus??null}),settled:()=>tail,close(){closed=true;active?.close();active=null;advancedPanel?.close();unsubscribe();section.remove();}};
}
