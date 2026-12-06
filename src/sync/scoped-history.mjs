import {cloneBoundedSyncJson,CAUSAL_PROTOTYPE_LIMITS as limits,buildSyncReachability} from './causal-prototype.mjs';
import {validateScopedRecord} from './scoped-wire.mjs';
import {planSchema3Transactions,validateSchema3Snapshot} from './layout-prototype.mjs';
import {packSchema3Operation} from './wire-prototype.mjs';
import {compareGraphBasis} from './graph-basis.mjs';
const canonical=v=>JSON.stringify(cloneBoundedSyncJson(v));
const empty=revision=>({schemaVersion:3,revision,groups:{},structures:{}});
export function projectScopedLayouts(records,scopes){
 const root=scopes[0],scopeIds=new Set(scopes.map(s=>s.id)),occupied=new Set(records.map(r=>r.id)),projected=[],checkpointIds=[];
 const entries=Object.entries(root.checkpoint.groups).sort(([a],[b])=>a<b?-1:1);
 for(let i=0;i<entries.length;i+=limits.changes){
  let id=i===0?root.id:(BigInt('0x'+root.id)+BigInt(i)).toString(16).padStart(32,'0').slice(-32);
  while(i!==0&&occupied.has(id))id=(BigInt('0x'+id)+1n).toString(16).padStart(32,'0').slice(-32);occupied.add(id);
  const changes=entries.slice(i,i+limits.changes).map(([group,record])=>({group,value:{schemaVersion:3,record,structures:record.note?{[record.note]:root.checkpoint.structures[record.note]}:{}}}));
  projected.push(packSchema3Operation({vault:root.vault,id,parents:checkpointIds.slice(-1),changes}));checkpointIds.push(id);
 }
 const checkpointHead=checkpointIds.at(-1);
 for(const r of records.filter(r=>r.kind==='layout'&&scopeIds.has(r.scopeRef))){
  const parents=r.operation.parents.filter(p=>!scopeIds.has(p));
  if(checkpointHead&&(r.operation.parents.some(p=>scopeIds.has(p))||!parents.length))parents.push(checkpointHead);
  projected.push({...r.operation,parents:[...new Set(parents)]});
 }
 return {records:projected,checkpointIds};
}
export function planScopedHistory(input,{vault,createModelForScope,localGraphBasis,getGraphBasis,indexOnly=false}={}){
 const bad=reason=>({kind:'blocked',reason,retained:input,heads:[]});
 if(!Array.isArray(input)||input.length>limits.operations)throw RangeError('scoped-operation-budget');
 const known=new Map();let bytes=0;
 try{for(const raw of input){const r=validateScopedRecord(raw,{vault}),body=canonical(r);bytes+=new TextEncoder().encode(body).length;if(bytes>limits.totalBytes)throw RangeError('scoped-total-budget');
  if(known.has(r.id)&&canonical(known.get(r.id))!==body)return bad('scoped-id-conflict');known.set(r.id,r);}}
 catch(e){if(e instanceof RangeError)throw e;return bad(e.message);}
 if(!known.size)return {kind:'empty',heads:[],retained:[]};
 const remaining=new Map(known),ready=[],done=new Set();
 while(remaining.size){const next=[...remaining.values()].filter(r=>r.parents.every(p=>done.has(p))).sort((a,b)=>a.id<b.id?-1:1);if(!next.length)break;for(const r of next){ready.push(r);done.add(r.id);remaining.delete(r.id);}}
 if(remaining.size)return {kind:[...remaining.values()].some(r=>r.parents.some(p=>!known.has(p)))?'waiting':'blocked',reason:'scoped-missing-or-cyclic-parent',heads:[],retained:input};
 const reach=buildSyncReachability(ready),parentIds=new Set(ready.flatMap(r=>r.parents)),heads=ready.filter(r=>!parentIds.has(r.id));
 for(const r of ready)if(r.kind==='layout'){
  const scope=known.get(r.scopeRef);if(scope?.kind!=='scope'||!reach.has(r.id,r.scopeRef))return bad('scoped-scope-dependency');
  for(const p of r.operation.parents){const parent=known.get(p);if(p!==r.scopeRef&&(parent?.kind!=='layout'||parent.scopeRef!==r.scopeRef)||!reach.has(r.id,p))return bad('scoped-layout-parent');}
 }
 let scopes=[...new Set(heads.map(r=>r.kind==='scope'?r.id:r.scopeRef))].map(id=>known.get(id)).sort((a,b)=>a.id<b.id?-1:1);
 const hasWork=s=>['user','migration','resolution'].includes(s.intent)||ready.some(r=>r.kind==='layout'&&r.scopeRef===s.id&&r.intent!=='structure'||reach.has(s.id,r.id)&&(r.kind==='scope'?['user','migration','resolution'].includes(r.intent):r.intent!=='structure'));
 if(scopes.some(hasWork))scopes=scopes.filter(hasWork);
 if(!scopes.length)return bad('scoped-no-scope');
 const context={heads:heads.map(r=>r.id),retained:ready,scopeRefs:scopes.map(s=>s.id)};
 if(scopes.length>8)return {kind:'blocked',reason:'scope-choice-budget',...context};
 if(indexOnly)return {kind:'indexed',scopes,...context};
 const contracts=new Set(scopes.map(s=>canonical(s.contract)));
 if(contracts.size>1)return {kind:'scope-review',reason:'scope-conflict',scopes,...context};
 if(new Set(scopes.map(s=>canonical({...s.checkpoint,revision:0}))).size>1)return {kind:'layout-review',reason:'scope-checkpoint-conflict',scopes,...context};
 const actualBasis=localGraphBasis??getGraphBasis?.(scopes[0].contract);
 if(actualBasis&&scopes.length>1&&scopes.every(s=>!hasWork(s)&&!Object.keys(s.checkpoint.groups).length)){
  const required=new Set(scopes.flatMap(s=>s.graphBasis.files.map(f=>f.path))),present=new Set(actualBasis.files.map(f=>f.path));
  if([...required].some(path=>!present.has(path)))return {kind:'waiting',reason:'waiting-note',selectedScope:scopes.reduce((a,b)=>a.graphBasis.files.length>=b.graphBasis.files.length?a:b),...context};
  const matching=scopes.filter(s=>compareGraphBasis(actualBasis,s.graphBasis).kind==='compatible');if(matching.length){scopes=matching;context.scopeRefs=scopes.map(s=>s.id);}
 }
 const selectedScope=scopes[0],projected=projectScopedLayouts(ready,scopes);
 const activeLayouts=ready.filter(r=>r.kind==='layout'&&context.scopeRefs.includes(r.scopeRef));
 const layoutParentIds=new Set(activeLayouts.flatMap(r=>r.operation.parents));
 const layoutHeads=activeLayouts.filter(r=>!layoutParentIds.has(r.id));
 const bases=layoutHeads.length?layoutHeads.map(r=>r.graphBasis):scopes.map(s=>s.graphBasis);
 if(new Set(bases.map(canonical)).size>1)return {kind:'layout-review',reason:'graph-basis-branches',selectedScope,scopes,...context};
 const graphBasis=bases[0];
 const effectiveBasis=localGraphBasis??getGraphBasis?.(selectedScope.contract);if(effectiveBasis){const compared=compareGraphBasis(effectiveBasis,graphBasis);if(compared.kind!=='compatible')return {kind:compared.kind==='waiting'?'waiting':'blocked',reason:compared.reason,selectedScope,graphBasis,...context};}
 let layoutPlan;
 try{layoutPlan=planSchema3Transactions(projected.records,{vault,baseline:empty(selectedScope.checkpoint.revision),createModel:()=>createModelForScope(selectedScope.contract)});}
 catch(e){if(e instanceof RangeError)throw e;return {...bad(e.message),selectedScope,graphBasis,...context};}
 const result={selectedScope,graphBasis,proposal:validateSchema3Snapshot(layoutPlan.proposal),layoutPlan,projectedRecords:projected.records,checkpointIds:projected.checkpointIds,scopes,...context,needsMerge:scopes.length>1};
 if(layoutPlan.status!=='candidate')return {kind:layoutPlan.decisions.some(d=>d.status==='conflict')?'layout-review':'blocked',reason:'graph-incompatible-or-conflict',...result};
 return {kind:'candidate',...result};
}
