import {cloneBoundedSyncJson} from './causal-prototype.mjs';
import {createScopedSession} from './scoped-session.mjs';
import {syncContentHash} from './persistence-prototype.mjs';
import {applySharedScope} from './scope-contract.mjs';
const clone=x=>cloneBoundedSyncJson(x),canonical=x=>JSON.stringify(clone(x));
export async function createScopedRuntime({session:base,privateStore,history,legacyHistory,vault,installation,prepareScope,getEpoch,getGraphEpoch,checkpoint,nextId}){
 const storage={
  readState:async()=>base.getScopedState(),
  saveState:value=>base.saveScopedState(value),
  async putRecord(record){const text=canonical(record),hash=await syncContentHash(text),path='scoped/records/'+record.id+'.'+hash+'.json';await privateStore.create(path,text);if(await privateStore.read(path,2097152)!==text)throw Error('scoped-private-write-conflict');},
  async getRecord(id,hash){const text=await privateStore.read('scoped/records/'+id+'.'+hash+'.json',2097152);return text===null?null:JSON.parse(text);}
 };
 const scoped=createScopedSession({storage,history,legacyHistory,vault,installation,prepareScope,getEpoch,getGraphEpoch,checkpoint,...(nextId?{nextId}:{})});await scoped.open();
 // Projection of the accepted records is pure for a given acceptance fingerprint; the
 // status path asks for it several times per render, so memoize the context, not the
 // returned objects (callers must never share mutable state).
 let acceptedContext=null,acceptedFingerprint=null;
 function accepted(s=scoped.state()){
  if(!s.accepted)return null;
  if(!acceptedContext||acceptedFingerprint!==s.accepted.fingerprint){acceptedContext=scoped.acceptedContext();acceptedFingerprint=s.accepted.fingerprint;}
  return {snapshot:s.accepted.snapshot,appliedIds:acceptedContext.records.map(r=>r.id),operations:acceptedContext.records.slice(),fingerprint:s.accepted.fingerprint};
 }
 const session={...base,
  state(){const raw=base.state(),s=scoped.state(),a=accepted(s);if(!a)return raw;const p=s.pending;
   return {...raw,accepted:a,scopedState:s,pending:p?{id:p.id,operation:p.record.operation??{changes:[]},proposal:p.proposal??p.record.checkpoint??a.snapshot,backup:a.snapshot,publicationAttempted:false,...(p.record.intent==='resolution'?{mode:'resolution',choice:p.choice}:{}),attempts:[]}:raw.pending};},
  getLocalDocument(){const doc=base.getLocalDocument(),a=scoped.state().localScopeDraft??scoped.state().accepted;if(!doc||!a)return doc;
   const data=clone(doc.data),effective=data.effective;effective.pipeline??={};effective.pipeline.config=applySharedScope(effective.pipeline.config??{},a.contract);
   return {...doc,data};
  },
  async readLocalPublication(before){const a=scoped.state().accepted;if(!a)return base.readLocalPublication(before);const proof=scoped.state().publications?.find(p=>p.beforeFingerprint===before&&p.afterFingerprint===a.fingerprint);if(proof?.repairedFrom){
   const original=scoped.state().archivedPending?.find(item=>item.id===proof.repairedFrom&&item.beforeFingerprint===before);
   if(original?.proposal)return {...proof,original:original.proposal};
  }
  return proof??null;},
  async compareAndSetLocalState(expected,value,{acceptedFingerprint}={}){const a=accepted();if(!scoped.state().accepted)return base.compareAndSetLocalState(expected,value,{acceptedFingerprint});if(a.fingerprint!==acceptedFingerprint)return {ok:false};const result=await base.compareAndSetLocalState(expected,value,{acceptedFingerprint:base.state().accepted.fingerprint});return accepted()?.fingerprint===acceptedFingerprint?result:{ok:false};},
  async close(){await scoped.close();await base.close();},
  async settled(){await scoped.settled();await base.settled();}
 };
 return {scoped,session,rawSession:base,history};
}
