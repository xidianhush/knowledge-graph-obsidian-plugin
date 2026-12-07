import {openObsidianConflictReview} from './obsidian-conflict-review.mjs';
const controllers=new WeakMap();
const basis=host=>{const s=host.state();return JSON.stringify([s.selected?.vault,s.externalEpoch,s.session?.accepted?.fingerprint,s.session?.pending?.id,s.session?.localState?.layoutDraft?.id,s.status,s.saveError]);};
export function openHostConflictReview({host,app,Modal,t,onClosed=()=>{},onResult=()=>{}}){
 let c=controllers.get(host);
 if(c){c.callbacks.add(onClosed);return c.opening;}
 c={callbacks:new Set([onClosed]),modal:null,unsubscribe:null,review:null};controllers.set(host,c);
 const finish=()=>{host.discardReview(c.review?.token);c.unsubscribe?.();controllers.delete(host);for(const fn of c.callbacks)fn();};
 c.opening=(async()=>{
  try{
   c.review=await host.previewConflict();
   if(c.review.kind!=='review'){onResult(c.review);finish();return {review:c.review,modal:null};}
   let captured=basis(host);
   c.modal=openObsidianConflictReview({app,Modal,t,review:c.review,pending:c.review.pending,managed:true,current:host.state().session?.accepted?.snapshot,
    onConfirm:async choice=>{let result;try{result=await host.confirmConflict(c.review.token,choice);}catch(error){result={kind:'held',reason:String(error?.message??error),state:host.state().session};}onResult(result);return result;},
    onRefresh:async()=>{host.discardReview(c.review.token);const review=await host.previewConflict();if(review.kind==='review'){c.review=review;review.current=host.state().session?.accepted?.snapshot;captured=basis(host);}else onResult(review);return review;},
    onCancel:()=>host.discardReview(c.review.token),onClosed:finish});
   c.unsubscribe=host.subscribe(()=>{if(captured!==basis(host))c.modal.invalidate?.();});
   return {review:c.review,modal:c.modal};
  }catch(error){host.discardReview(c.review?.token);finish();throw error;}
 })();return c.opening;
}
