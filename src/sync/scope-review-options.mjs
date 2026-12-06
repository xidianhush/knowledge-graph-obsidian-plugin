import {planScopedHistory} from './scoped-history.mjs';
import {reviewSchema3Conflict,buildSchema3ConflictResolution} from './conflict-resolution-prototype.mjs';
import {planSchema3Transactions} from './layout-prototype.mjs';
import {randomSyncOperationId} from './author-prototype.mjs';
export function scopedBranchRecords(scopeId,all){
 const byId=new Map(all.map(r=>[r.id,r])),ids=new Set([scopeId,...all.filter(r=>r.kind==='layout'&&r.scopeRef===scopeId).map(r=>r.id)]),todo=[...ids];
 while(todo.length){const r=byId.get(todo.pop());for(const p of r?.parents??[])if(!ids.has(p)){ids.add(p);todo.push(p);}}
 return all.filter(r=>ids.has(r.id));
}
export function scopePlanOptions(plan,{vault,prepared,nextId=randomSyncOperationId}){
 const pair=(scope,id,snapshot,graphBasis,blocked)=>({id,contract:scope.contract,snapshot,graphBasis,origin:scope.origin,...(blocked?{blocked}:{})});
 if(plan.kind==='candidate')return [pair(plan.selectedScope,plan.selectedScope.id,plan.proposal,plan.graphBasis)];
 if(plan.layoutPlan&&plan.projectedRecords){
  const scope=plan.selectedScope,p=prepared(scope.contract),choices=[];
  try{
   const review=reviewSchema3Conflict(plan.projectedRecords,{vault,revision:plan.proposal.revision});
   for(const choice of review.choices){
    const resolved=buildSchema3ConflictResolution(plan.projectedRecords,{vault,revision:plan.proposal.revision,choice:choice.id,id:nextId()});
    const out=planSchema3Transactions([...plan.projectedRecords,resolved.operation],{vault,baseline:{schemaVersion:3,revision:plan.proposal.revision,groups:{},structures:{}},createModel:()=>p.createModel()});
    if(out.status==='candidate')choices.push(pair(scope,scope.id+':'+choice.id,out.proposal,plan.graphBasis));
   }
  }catch{/* Keep incompatible originals available for backup without offering an unsafe choice. */}
  return choices.length?choices:[pair(scope,scope.id,scope.checkpoint,scope.graphBasis,plan.reason??plan.kind)];
 }
 const options=[];
 for(const scope of plan.scopes??(plan.selectedScope?[plan.selectedScope]:[])){
  const p=prepared(scope.contract),own=planScopedHistory(scopedBranchRecords(scope.id,plan.retained),{vault,createModelForScope:()=>p.createModel(),getGraphBasis:()=>p.graphBasis});
  if(own.kind==='candidate'||own.layoutPlan)options.push(...scopePlanOptions(own,{vault,prepared,nextId}));
  else options.push(pair(scope,scope.id,scope.checkpoint,scope.graphBasis,own.reason??own.kind));
 }
 return options;
}
