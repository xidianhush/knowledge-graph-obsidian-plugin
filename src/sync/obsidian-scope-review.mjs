import {installDialogDismiss} from './dialog-dismiss.mjs';
import {renderObsidianLayoutPreview} from './obsidian-conflict-review.mjs';
import {paintSyncStatus} from './sync-status-tone.mjs';
const owners=new WeakMap(),opening=new WeakMap();
export async function openHostScopeReview(options){const host=options.host;if(opening.has(host))return opening.get(host);const work=openScopeReview(options);opening.set(host,work);try{return await work;}finally{opening.delete(host);}}
async function openScopeReview({host,app,Modal,t,onClosed=()=>{},mode='resolve',recovery={}}){
 if(owners.has(host))return owners.get(host);
 const preview=()=>mode==='restore'?host.previewScopeRestore(recovery):host.previewScope(),discard=token=>mode==='restore'?host.discardScopeRestore?.(token):host.discardScope?.(token);
 const stamp=()=>JSON.stringify([host.scopeState()?.accepted?.fingerprint,host.scopeState()?.pending?.id,host.state().externalEpoch,host.state().session?.localState?.layoutDraft?.id]);
 let shownStamp=stamp(),review=await preview();if(review.kind!=='review')return {review,modal:null};
 let unsubscribe=()=>{};
 class ScopeModal extends Modal{
  close(){if(this.busy){this.closeRequested=true;return;}super.close();}
  onOpen(){installDialogDismiss(this,{label:t('sync.dialog.close'),isBusy:()=>!!this.busy});this.render();}
  render(){
   const doc=this.contentEl.ownerDocument,root=this.contentEl;root.replaceChildren();this.modalEl.style.width='min(840px, calc(100vw - 24px))';root.style.cssText='max-height:80vh;overflow:auto;padding-top:16px;';this.selected=review.pending?review.options[0]?.id:null;
   const text=(p,tag,value)=>{const e=doc.createElement(tag);e.textContent=value;p.append(e);return e;};
   this.title=text(root,'h2',t(mode==='restore'?'sync.scope.restoreTitle':review.pending?'sync.scope.pendingTitle':'sync.scope.title'));this.title.style.paddingRight='42px';
   text(root,'p',t(mode==='restore'?'sync.scope.restoreHelp':review.pending?'sync.scope.pendingHelp':'sync.scope.help'));
   const cards=text(root,'div','');cards.setAttribute('role','radiogroup');cards.setAttribute('aria-label',t('sync.scope.title'));cards.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px;';
   this.cards=[];
   const choose=(option,card)=>{if(this.busy||this.done||this.stale||option.blocked||review.pending)return;this.selected=option.id;for(const e of this.cards){const selected=e===card;e.setAttribute('aria-checked',String(selected));e.style.borderColor=selected?'var(--interactive-accent)':'var(--background-modifier-border)';}this.confirm.disabled=false;};
   for(const [i,option]of review.options.entries()){
    const card=text(cards,'div','');card.dataset.scopeChoice=option.id;card.tabIndex=option.blocked?-1:0;card.setAttribute('role','radio');card.setAttribute('aria-checked',String(this.selected===option.id));card.setAttribute('aria-disabled',String(!!option.blocked));card.style.cssText='border:2px solid var(--background-modifier-border);border-radius:10px;padding:12px;min-width:0;overflow-wrap:anywhere;cursor:pointer;';
    text(card,'strong',t(option.id==='local'?'sync.scope.localOption':'sync.scope.option',{n:i+1}));
    text(card,'p',t('sync.scope.fileCount',{n:option.graphBasis?.files?.length??0}));
    if(option.blocked)text(card,'p',t('sync.scope.optionWaiting'));
    for(const [group,record]of Object.entries(option.snapshot?.groups??{}).slice(0,3))renderObsidianLayoutPreview(card,{group,value:{record,structures:option.snapshot.structures??{}}},t);
    if(!Object.keys(option.snapshot?.groups??{}).length)text(card,'p',t('receive.resolutionAuto'));
    const details=text(card,'details','');text(details,'summary',t('sync.scope.rules'));details.addEventListener('click',e=>e.stopPropagation());details.addEventListener('toggle',()=>{if(details.open&&!details.querySelector('pre')){const pre=text(details,'pre',JSON.stringify(option.contract.scope,null,2));pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;';}});
    card.addEventListener('click',()=>choose(option,card));card.addEventListener('keydown',e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();choose(option,card);}});this.cards.push(card);
   }
   text(root,'p',t('sync.scope.retained'));
   this.feedback=text(root,'p','');this.feedback.style.whiteSpace='pre-line';this.feedback.setAttribute('role','status');this.feedback.dataset.scopeFeedback='true';
   const actions=text(root,'div','');actions.style.cssText='display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:16px;';
   const button=(label,handler)=>{const b=text(actions,'button',label);b.type='button';b.style.cssText='min-height:44px;white-space:normal;';b.addEventListener('click',handler);return b;};
   this.cancel=button(t('sync.scope.later'),()=>this.close());this.cancel.dataset.scopeCancel='true';
   this.refresh=button(t('sync.review.refresh'),async()=>{if(this.busy||this.done)return;this.busy=true;this.refresh.disabled=true;try{const captured=stamp(),next=await preview();if(next.kind==='review'){discard(review.token);review=next;shownStamp=captured;this.stale=false;this.render();}else this.feedback.textContent=t('sync.scope.optionWaiting');}catch{this.feedback.textContent=t('sync.scope.failed');}finally{this.busy=false;this.refresh.disabled=false;if(stamp()!==shownStamp)this.invalidate();this.kgDismiss?.finish();if(this.closeRequested)this.close();}});this.refresh.dataset.scopeRefresh='true';
   this.confirm=button(t(mode==='restore'?'sync.scope.restoreConfirm':review.pending?'receive.resolutionRetry':'sync.scope.confirm'),async()=>{
    if(this.busy||this.done||this.stale||!this.selected)return;this.busy=true;this.committed=true;this.confirm.disabled=true;this.refresh.disabled=true;this.feedback.textContent=t('sync.scope.saving');
    try{const result=await(mode==='restore'?host.confirmScopeRestore(review.token,this.selected):host.confirmScope(review.token,this.selected));if(['accepted','accepted-deferred','saved','restored-local'].includes(result.kind)){this.done=true;this.title.textContent=t(mode==='restore'?'sync.scope.restoredTitle':'sync.scope.savedTitle');this.feedback.textContent=t(mode==='restore'?'sync.scope.restored':'sync.scope.saved');paintSyncStatus(this.feedback,'saved');this.confirm.style.display='none';this.refresh.style.display='none';this.cancel.textContent=t('sync.review.close');}
     else{this.stale=true;this.feedback.textContent=t(host.scopeState()?.pending?'sync.scope.pendingHelp':'sync.scope.changed');paintSyncStatus(this.feedback,'held');}}
    catch{this.stale=true;this.feedback.textContent=t('sync.scope.failed');paintSyncStatus(this.feedback,'held');}
    finally{this.busy=false;this.refresh.disabled=false;this.kgDismiss?.finish();if(this.closeRequested)this.close();}
   });this.confirm.dataset.scopeConfirm='true';this.confirm.disabled=!this.selected;
  }
  invalidate(){if(this.busy||this.done||this.stale)return;this.stale=true;this.selected=null;this.confirm.disabled=true;this.feedback.textContent=t('sync.scope.changed');paintSyncStatus(this.feedback,'held');}
  onClose(){unsubscribe();discard(review.token);host.dismissNotice?.();owners.delete(host);this.contentEl.replaceChildren();onClosed();}
 }
 const modal=new ScopeModal(app),result={review,modal};owners.set(host,result);
 unsubscribe=host.subscribe(()=>{if(stamp()!==shownStamp)modal.invalidate();});modal.open();if(stamp()!==shownStamp)modal.invalidate();return result;
}
