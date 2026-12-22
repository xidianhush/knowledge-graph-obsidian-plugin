import {openHostScopeReview} from './obsidian-scope-review.mjs';
import {openHostConflictReview} from './obsidian-conflict-controller.mjs';
import {describeEasySync,layoutMismatch} from './obsidian-easy-settings.mjs';
import {paintSyncStatus} from './sync-status-tone.mjs';
// A sibling of the graph host, outside its shadow DOM and gesture surface.
export function mountObsidianSyncNotice({container,graphHost,host,app,Modal,t,onboarding=null,onSettings=()=>{},refreshGraph=()=>{}}){
 const doc=container.ownerDocument,win=doc.defaultView,row=doc.createElement('div'),message=doc.createElement('span'),button=doc.createElement('button'),label=doc.createElement('label'),checkbox=doc.createElement('input'),caption=doc.createElement('span'),later=doc.createElement('button');
 row.dataset.syncNotice='true';row.setAttribute('role','status');row.setAttribute('aria-live','polite');
 row.style.cssText='display:none;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:6px 12px;box-sizing:border-box;max-width:100%;background:var(--background-secondary);border-bottom:1px solid var(--background-modifier-border);';
 message.style.cssText='flex:1 1 180px;overflow-wrap:anywhere;';
 for(const b of [button,later]){b.type='button';b.style.cssText='min-height:44px;white-space:normal;height:auto;max-width:100%;';}
 label.style.cssText='display:flex;align-items:center;gap:8px;min-height:44px;';checkbox.type='checkbox';checkbox.dataset.syncFirstEnable='true';label.append(checkbox,caption);later.dataset.syncFirstDismiss='true';row.append(message,label,button,later);container.prepend(row);
 let closed=false,busy=false,signature=null,frame=null,renderFrame=null,reviewTransferred=false;
 // Height last written to the graph host; 0 means "no row reserved". The notice
 // must not touch the host or refresh the canvas when the reserved height is
 // unchanged, otherwise transient sync states interrupt layout drags.
 let appliedHeight=0;
 let reviewOwner={modal:null,closed:false,close(){if(this.closed)return;this.closed=true;this.modal?.close();}};
 // Transfer the owner even while preview is pending. A late modal belongs to
 // the rebuilt view, or is closed immediately if that view has since ended.
 const attachReview=modal=>{if(reviewOwner.closed||closed&&!reviewTransferred)modal?.close();else if(modal)reviewOwner.modal=modal;};
 const previousHeight=graphHost?.style.height,previousTop=graphHost?.style.top;
 function measure(){if(closed)return;const h=row.getBoundingClientRect().height;if(h===appliedHeight)return;appliedHeight=h;if(graphHost){graphHost.style.height=h?'calc(100% - '+h+'px)':previousHeight;graphHost.style.top=h&&win.getComputedStyle(graphHost).position==='absolute'?h+'px':previousTop;}refreshGraph();}
 function schedule(){if(frame!==null)return;frame=win.requestAnimationFrame(()=>{frame=null;measure();});}
 function render(){if(closed)return;const state=host.state(),a=state.attention?.kind==='draftReview'&&state.attention.reason==='local-settings-editing'?{...state.attention,kind:'editing'}:state.attention,active=a&&a.kind!=='updating'?a:null,o=onboarding?.state(),easy=host.easySyncState(),view=describeEasySync(easy,state),first=!active&&!!o?.visible;
  const mismatch=layoutMismatch(active),statusText=t(mismatch?'sync.outline.status':'sync.easy.status.'+(active?.kind??view.status));
  const key=JSON.stringify([active,o,view,t('sync.first.prompt'),statusText]);if(key===signature)return;signature=key;
  row.style.display=active||first?'flex':'none';row.hidden=!active&&!first;
  message.textContent=active?statusText:first?o.error?t('sync.first.failed'):o.busy?t('sync.easy.status.joining'):o.progress?t('sync.easy.status.'+view.status):t('sync.first.prompt')+' '+t('sync.first.help'):'';
  paintSyncStatus(message,active?.kind??(o?.progress?view.status:o?.error?'error':'idle'));
  label.style.display=first&&!o.progress?'flex':'none';label.hidden=!first||o.progress;caption.textContent=t('sync.first.enable');checkbox.checked=!!o?.enabled||!!o?.busy;checkbox.disabled=!!o?.busy;
  later.style.display=first?'':'none';later.hidden=!first;later.textContent=t('sync.first.later');later.disabled=!!o?.busy;
  const showButton=!!active||first&&o.progress&&view.action&&view.action!=='check';button.style.display=showButton?'':'none';button.hidden=!showButton;
  button.textContent=mismatch?t('sync.outline.steps'):active?.action==='scope'?t('sync.scope.action'):active?.action==='conflict'?t('sync.easy.action.conflict'):t('sync.notice.settings');button.disabled=busy;schedule();
 }
 // Coalesce host/onboarding change bursts into one render per frame: host state
 // queries are not free and several emits can arrive for a single save.
 const scheduleRender=()=>{if(renderFrame!==null)return;renderFrame=win.requestAnimationFrame(()=>{renderFrame=null;render();});};
 async function act(){if(closed||busy)return;busy=true;button.disabled=true;try{if(host.state().attention?.action==='scope'){const opened=await openHostScopeReview({host,app,Modal,t});attachReview(opened.modal);}else if(host.state().attention?.action==='conflict'){
   const opened=await openHostConflictReview({host,app,Modal,t});attachReview(opened.modal);if(!opened.modal&&!closed)onSettings();
  }else onSettings();}catch{message.textContent=t('sync.review.failed');signature=null;}finally{busy=false;if(!closed)button.disabled=false;}}
 const enable=()=>{if(checkbox.checked)void onboarding?.enable().then(async()=>{if(!closed&&host.state().attention?.action==='scope'&&host.shouldAutoOpenNotice?.()!==false){const opened=await openHostScopeReview({host,app,Modal,t});attachReview(opened.modal);}});},dismiss=()=>void onboarding?.dismiss();
 checkbox.addEventListener('change',enable);later.addEventListener('click',dismiss);button.addEventListener('click',act);
 const unsubscribe=host.subscribe(scheduleRender),offOnboarding=onboarding?.subscribe(scheduleRender),observer=win.ResizeObserver?new win.ResizeObserver(schedule):null;observer?.observe(row);render();
 return {render,takeReview(){reviewTransferred=true;return reviewOwner;},adoptReview(owner){if(!owner)return;if(closed)owner.close();else{reviewOwner.close();reviewOwner=owner;}},close(){if(closed)return;closed=true;unsubscribe();offOnboarding?.();observer?.disconnect();if(frame!==null)win.cancelAnimationFrame(frame);if(renderFrame!==null)win.cancelAnimationFrame(renderFrame);button.removeEventListener('click',act);checkbox.removeEventListener('change',enable);later.removeEventListener('click',dismiss);if(!reviewTransferred)reviewOwner.close();row.remove();if(graphHost){graphHost.style.height=previousHeight;graphHost.style.top=previousTop;}}};
}
