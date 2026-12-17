import {cloneBoundedSyncJson} from './causal-prototype.mjs';

const canonical=value=>JSON.stringify(cloneBoundedSyncJson(value));

// Read-only observation of a scoped layout. A receipt for the shared log
// cannot stand in for a successful render. Never use this to authorize a write.
export function observeLayoutReview({accepted,pending,scan,probe}){
 const local=pending?'pending':'idle';
 const compatibility=probe?.ok===true?'compatible':probe?.ok===false?'incompatible':'unknown';
 const result=(shared,next)=>({local,shared,compatibility,next});
 if(!pending)return result('unknown','none');
 if(!accepted||pending.record?.kind!=='layout'||pending.record.intent!=='user'||
    pending.id!==pending.record.id||pending.beforeFingerprint!==accepted.fingerprint||
    pending.record.scopeRef!==accepted.scopeRef)return result('unknown','inspect-local');
 if(!scan||scan.blockers.length)return result('unknown','inspect-history');
 const matches=scan.records.filter(record=>record.id===pending.id);
 if(matches.length>1||matches.some(record=>canonical(record)!==canonical(pending.record)))
  return result('conflict','inspect-history');
 const shared=matches.length?'written':'absent';
 const expected=new Set(accepted.recordRefs.map(ref=>ref.id));
 if(accepted.recordRefs.some(ref=>scan.canonicalFiles.get(ref.id)!==ref.hash)||
    scan.records.some(record=>!expected.has(record.id)&&record.id!==pending.id))
  return result(shared,'inspect-history');
 if(compatibility==='unknown')return result(shared,'check-layout');
 if(compatibility==='incompatible')return result(shared,'inspect-groups');
 return result(shared,shared==='written'?'verify-acceptance':'review-publication');
}
