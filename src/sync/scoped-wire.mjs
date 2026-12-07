import {cloneBoundedSyncJson,CAUSAL_PROTOTYPE_LIMITS as limits} from './causal-prototype.mjs';
import {createScopeContract} from './scope-contract.mjs';
import {validateGraphBasis} from './graph-basis.mjs';
import {validateSchema3Snapshot,inspectSchema3History} from './layout-prototype.mjs';
const ID=/^[a-f0-9]{32}$/,HASH=/^[a-f0-9]{64}$/;
export function validateScopedRecord(raw,{vault}={}){
 const r=cloneBoundedSyncJson(raw,{maxBytes:limits.recordBytes});
 const keys=r.kind==='scope'?'checkpoint,contract,graphBasis,id,intent,kind,origin,parents,protocol,vault':'graphBasis,id,intent,kind,operation,parents,protocol,scopeRef,vault';
 if(Object.keys(r).sort().join(',')!==keys||r.protocol!==1||r.vault!==vault||!ID.test(r.id)||!Array.isArray(r.parents)||r.parents.length>limits.parents||new Set(r.parents).size!==r.parents.length||r.parents.some(p=>!ID.test(p)||p===r.id))throw Error('scoped-envelope');
 validateGraphBasis(r.graphBasis);
 if(r.kind==='scope'){
  if(!['bootstrap','user','migration','resolution','structure'].includes(r.intent))throw Error('scope-intent');
  if(JSON.stringify(createScopeContract({...r.contract?.scope,layout:r.contract?.compatibility?.layout}))!==JSON.stringify(r.contract))throw Error('scope-contract');
  validateSchema3Snapshot(r.checkpoint);
  if(r.intent==='bootstrap'&&(Object.keys(r.checkpoint.groups).length||Object.keys(r.checkpoint.structures).length||JSON.stringify(r.contract.scope)!==JSON.stringify(createScopeContract({}).scope)||r.origin?.records?.length))throw Error('scope-bootstrap-work');if(r.intent==='structure'&&!r.parents.length)throw Error('scope-structure-parent');
  if(r.origin!==null){const o=r.origin;if(!o||Object.keys(o).sort().join(',')!=='records,sourceFingerprint,transport'||!['attempts-v1','v2'].includes(o.transport)||!HASH.test(o.sourceFingerprint)||!Array.isArray(o.records)||o.records.length>limits.operations||o.records.some(f=>!ID.test(f.id)||!HASH.test(f.hash))||new Set(o.records.map(f=>f.id)).size!==o.records.length)throw Error('scope-origin');}
 }else if(r.kind==='layout'){
  if(!ID.test(r.scopeRef)||!['user','structure','resolution'].includes(r.intent)||r.operation?.id!==r.id||r.operation?.protocol!==2||r.operation.vault!==vault||inspectSchema3History([r.operation],{vault}).index.issues.length)throw Error('scoped-layout');
 }else throw Error('scoped-kind');
 return r;
}
