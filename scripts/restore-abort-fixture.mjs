// Synthetic restore interruption probe. No OS/device claim; runs against the
// real built plugin in the browser fixture and only patches IDB transactions.
const DB='knowledge-map-sync-v2-private';
const ID='f'.repeat(32);

function memoryDestination(){
  const files=new Map();
  return {
    async read(name,max){
      if(!files.has(name))return null;
      const text=files.get(name);
      if(new TextEncoder().encode(text).length>max)throw Error('memory-read-budget');
      return text;
    },
    async create(name,text){
      if(files.has(name)){if(files.get(name)!==text)throw Error('memory-conflict');return 'exists';}
      files.set(name,text);return 'created';
    },
    names:()=>[...files.keys()].sort()
  };
}

function installAbortPlan({readonly=[],readwrite=[]}={}){
  const original=IDBDatabase.prototype.transaction,counts={readonly:0,readwrite:0},aborted=[];
  IDBDatabase.prototype.transaction=function(...args){
    const tx=original.apply(this,args);
    const mode=args[1];
    if(this.name===DB&&(mode==='readonly'||mode==='readwrite')){
      counts[mode]++;
      const wanted=mode==='readonly'?readonly:readwrite;
      if(wanted.includes(counts[mode])){
        aborted.push({mode,ordinal:counts[mode],stack:new Error().stack});
        queueMicrotask(()=>{try{tx.abort();}catch{}});
      }
    }
    return tx;
  };
  return {counts,aborted,restore(){IDBDatabase.prototype.transaction=original;}};
}

function recordsOf(state){
  const accepted=state?.scopeState?.accepted;
  if(Array.isArray(accepted?.recordRefs))return accepted.recordRefs.length;
  if(Array.isArray(accepted?.records))return accepted.records.length;
  if(Number.isSafeInteger(accepted?.records))return accepted.records;
  if(Array.isArray(accepted?.snapshot?.records))return accepted.snapshot.records.length;
  return null;
}

export async function runRestoreAbortScenario({name,readonly=[],readwrite=[]}={}){
  const host=window.qa.plugins.pc.syncHost;
  await host.settled();
  const before=host.state();
  const destination=memoryDestination();
  const exported=await host.exportRecovery({destination,id:ID});
  const review=await host.previewScopeRestore({source:destination,id:ID});
  if(review?.kind!=='review')throw Error('restore-review-'+String(review?.kind));
  const option=review.options?.[0];
  if(!option)throw Error('restore-no-options');
  const plan=installAbortPlan({readonly,readwrite});
  let result=null,error=null;
  try{result=await host.confirmScopeRestore(review.token,option.id);}
  catch(e){error=e.message;}
  finally{plan.restore();}
  await host.settled();
  const after=host.state();
  return {
    name,
    exported:exported?.kind??null,
    reviewOptions:review.options.length,
    option:option.id,
    error,
    resultKind:result?.kind??null,
    resultReason:result?.reason??null,
    status:after.status,
    recoveryReason:after.recoveryReason,
    acceptedBefore:recordsOf(before),
    acceptedAfter:recordsOf(after),
    acceptedFingerprintBefore:before.scopeState?.accepted?.fingerprint??null,
    acceptedFingerprintAfter:after.scopeState?.accepted?.fingerprint??null,
    localDraft:after.scopeState?.localScopeDraft??null,
    layoutDraft:after.session?.localState?.layoutDraft??null,
    counts:plan.counts,
    aborted:plan.aborted.map(({mode,ordinal,stack})=>({mode,ordinal,top:String(stack).split('\n').slice(1,10).join('\n')})),
    destinationFiles:destination.names().length
  };
}
