// A3: compare the production readonly retry against same-connection,
// delayed-same-connection and explicit reconnect strategies. This is a
// mechanism probe, not evidence about iOS suspension behavior.
import {openIndexedDbSyncStore} from '/src/sync/indexeddb-store-prototype.mjs';
const DB='knowledge-map-sync-v2-private',INSTALLATION='d'.repeat(32),VAULT='e'.repeat(32);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const open=()=>openIndexedDbSyncStore({installation:INSTALLATION,vault:VAULT});

const original=IDBDatabase.prototype.transaction;
function abortPlan({readonly=[],readwrite=[]}={}){
  const counts={readonly:0,readwrite:0},aborted=[];
  IDBDatabase.prototype.transaction=function(...args){
    const tx=original.apply(this,args),mode=args[1];
    if(this.name===DB&&(mode==='readonly'||mode==='readwrite')){
      counts[mode]++;
      const wanted=mode==='readonly'?readonly:readwrite;
      if(wanted.includes(counts[mode])){
        aborted.push({mode,ordinal:counts[mode]});
        queueMicrotask(()=>{try{tx.abort();}catch{}});
      }
    }
    return tx;
  };
  return {counts,aborted,restore(){IDBDatabase.prototype.transaction=original;}};
}
async function run(plan,action){
  const state=abortPlan(plan);let value=null,error=null;
  try{value=await action();}catch(e){error=e.message;}finally{state.restore();}
  return {...state,value,error};
}

export async function runIdbRetryScenarios(){
  await new Promise((resolve,reject)=>{
    const request=indexedDB.deleteDatabase(DB);
    request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('delete-blocked'));
  });
  const results={};
  const store=await open();
  await store.create('records/a','alpha');
  results.seed=await store.read('records/a',100);

  const single=await run({readonly:[1]},()=>store.read('records/a',100));
  results.singleAbort={error:single.error,value:single.value,counts:single.counts,aborted:single.aborted};

  const double=await run({readonly:[1,2]},()=>store.read('records/a',100));
  results.doubleAbort={error:double.error,value:double.value,counts:double.counts,aborted:double.aborted};

  const triple=await run({readonly:[1,2,3]},()=>store.read('records/a',100));
  results.tripleAbort={error:triple.error,value:triple.value,counts:triple.counts,aborted:triple.aborted};

  results.sameConnectionAfter={value:await store.read('records/a',100)};

  const delayed=await run({readonly:[1,2]},async()=>{
    try{return await store.read('records/a',100);}catch(e){if(e.message!=='sync-idb-transaction-aborted')throw e;await wait(50);return store.read('records/a',100);}
  });
  results.delayedSameConnection={error:delayed.error,value:delayed.value,counts:delayed.counts,aborted:delayed.aborted};

  await store.close();
  const reopened=await open();
  results.closeAndReopen={value:await reopened.read('records/a',100)};

  const write=await run({readwrite:[1]},()=>reopened.create('records/b','beta'));
  results.readwriteAbort={error:write.error,value:write.value,counts:write.counts,aborted:write.aborted};
  results.readwriteNotCommitted={value:await reopened.read('records/b',100)};

  const reconnect=await run({readonly:[1,2]},async()=>{
    try{return await reopened.read('records/a',100);}catch(e){
      if(e.message!=='sync-idb-transaction-aborted')throw e;
      await reopened.close();const next=await open();const value=await next.read('records/a',100);await next.close();return value;
    }
  });
  results.reconnectOnFailure={error:reconnect.error,value:reconnect.value,counts:reconnect.counts,aborted:reconnect.aborted};

  await reopened.close();
  return results;
}
