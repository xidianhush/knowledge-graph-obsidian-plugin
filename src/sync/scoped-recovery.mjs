import {compareGraphBasis} from './graph-basis.mjs';
import {validateScopedRecord} from './scoped-wire.mjs';
import {createScopeContract} from './scope-contract.mjs';
import {planScopedHistory} from './scoped-history.mjs';
import {scopedBranchRecords,scopePlanOptions} from './scope-review-options.mjs';
import {probeSchema3Snapshot,validateSchema3Snapshot} from './layout-prototype.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export async function prepareScopedRecovery({archive,vault,prepareScope}){
 if(archive?.version!==1||!Array.isArray(archive.records)||archive.records.length>1024)throw Error('scope-recovery-version');
 const records=archive.records.map(r=>validateScopedRecord(r,{vault})),options=[],seen=new Set();
 const candidates=records.filter(r=>r.kind==='scope');
 const drafts=[archive.state?.localScopeDraft,...(archive.state?.archivedLocalWork??[]).map(w=>w.scopeDraft??w)];
 const intents=[...(archive.state?.archivedPending??[]),archive.state?.pending].filter(Boolean);
 const checkedIntents=intents.map(p=>({pending:p,record:validateScopedRecord(p.record,{vault})}));
 const roots=new Map([...records,...checkedIntents.map(p=>p.record)].filter(r=>r.kind==='scope').map(r=>[r.id,r]));
 for(const {pending,record}of checkedIntents){
  if(record.kind==='scope')drafts.push({contract:record.contract,snapshot:record.checkpoint,graphBasis:record.graphBasis});
  else{const root=roots.get(record.scopeRef);if(root&&pending.proposal)drafts.push({contract:root.contract,snapshot:validateSchema3Snapshot(pending.proposal),graphBasis:record.graphBasis});}
 }
 const prepared=new Map(),get=async contract=>{const key=JSON.stringify(contract);if(!prepared.has(key))prepared.set(key,await prepareScope(contract));return prepared.get(key);};
 const add=o=>{const key=JSON.stringify([o.contract,o.snapshot,o.graphBasis]);if(!seen.has(key)){seen.add(key);options.push({...o,id:'restore-'+options.length});}};
 for(const scope of candidates){
  if(options.length>=32)throw Error('scope-recovery-choice-budget');
  await get(scope.contract);
  const branch=scopedBranchRecords(scope.id,records),plan=planScopedHistory(branch,{vault,createModelForScope:c=>prepared.get(JSON.stringify(c)).createModel(),getGraphBasis:c=>prepared.get(JSON.stringify(c))?.graphBasis});
  for(const o of scopePlanOptions(plan,{vault,prepared:c=>prepared.get(JSON.stringify(c))}))add(o);
 }
 for(const draft of drafts){
  if(!draft?.contract||!draft.snapshot||!draft.graphBasis)continue;
  const contract=createScopeContract({...draft.contract.scope,layout:draft.contract.compatibility?.layout});
  if(!same(contract,draft.contract))throw Error('scope-recovery-contract');
  const snapshot=validateSchema3Snapshot(draft.snapshot),p=await get(contract);
  add({contract,snapshot,graphBasis:draft.graphBasis,blocked:(compareGraphBasis(p.graphBasis,draft.graphBasis).kind!=='compatible'||!probeSchema3Snapshot(snapshot,()=>p.createModel()).ok)?'graph-incompatible':p.missingKnownFiles?.length?'waiting-note':null});
 }
 return options;
}
