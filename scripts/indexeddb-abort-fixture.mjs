// Synthetic interruption injection into real browser transactions. No OS claim.
import {openIndexedDbSyncStore} from '/src/sync/indexeddb-store-prototype.mjs';
async function inject(mode,limit,action){
 const original=IDBDatabase.prototype.transaction;let transactions=0,aborted=0,value=null,error=null;
 IDBDatabase.prototype.transaction=function(...args){
  const tx=original.apply(this,args);
  if(args[1]===mode){transactions++;if(aborted<limit){aborted++;queueMicrotask(()=>{try{tx.abort();}catch{}});}}
  return tx;
 };
 try{value=await action();}catch(e){error=e.message;}
 finally{IDBDatabase.prototype.transaction=original;}
 return {value,error,transactions,aborted};
}
async function partialCursor(action){
 const original=IDBCursor.prototype.continue;let aborted=0,value=null,error=null;
 IDBCursor.prototype.continue=function(...args){
  const tx=this.source.transaction,result=original.apply(this,args);
  if(!aborted){aborted++;queueMicrotask(()=>tx.abort());}return result;
 };
 try{value=await action();}catch(e){error=e.message;}
 finally{IDBCursor.prototype.continue=original;}
 return {value,error,aborted};
}
export async function resumePlugin(qa){
 const host=qa.plugins.mobile.syncHost,before=host.state().scopeState.accepted,observed=[];
 const unsubscribe=host.subscribe(()=>{const s=host.state();observed.push({status:s.status,reason:s.recoveryReason});});
 const result=await inject('readonly',1,async()=>{
  // Reproduce the storage interruption as the production focus listener wakes.
  // Use the same authorized resume entry as the coalesced focus wake, so the
  // interrupted read belongs to the lifecycle admission rather than a UI poll.
  try{await host.resumeEasySync();}catch{}
  window.dispatchEvent(new Event('focus'));
  await new Promise(resolve=>setTimeout(resolve,1500));await host.settled();return host.state();
 });
 unsubscribe();const s=host.state();
 return {injection:{error:result.error,transactions:result.transactions,aborted:result.aborted},status:s.status,reason:s.recoveryReason,
  faulted:s.session?.faulted,acceptedUnchanged:JSON.stringify(before)===JSON.stringify(s.scopeState.accepted),observed};
}
export async function checkStoreAborts(){
 const store=await openIndexedDbSyncStore({installation:'b'.repeat(32),vault:'c'.repeat(32),beforeCreateCommit:(path,abort)=>{if(path==='cancelled')abort();}});
 const release=await store.acquire('b'.repeat(32));await store.create('records/one','original');
 const results={};
 results.read=await inject('readonly',1,()=>store.read('records/one',100));
 results.twoAborts=await inject('readonly',2,()=>store.read('records/one',100));
 results.twoInventoryAborts=await inject('readonly',2,()=>store.inventory());
 results.list=await inject('readonly',1,()=>store.list('records'));
 results.inventory=await inject('readonly',1,()=>store.inventory());
 results.partialList=await partialCursor(()=>store.list('records'));
 results.partialInventory=await partialCursor(()=>store.inventory());
 results.boundedInventory=await inject('readonly',0,()=>store.inventory({maxFiles:1}));
 results.persistent=await inject('readonly',Infinity,()=>store.read('records/one',100));
 results.validation=await inject('readonly',0,()=>store.read('records/one',1));
 results.write=await inject('readwrite',0,()=>store.create('cancelled','never-committed'));
 results.cancelledRow=await store.read('cancelled',100);
 results.duplicate=await store.create('records/one','replacement');results.original=await store.read('records/one',100);
 await release();await store.close();return results;
}
