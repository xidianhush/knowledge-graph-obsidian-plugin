import {CAUSAL_PROTOTYPE_LIMITS,cloneBoundedSyncJson} from './causal-prototype.mjs';
import {probeSchema3Snapshot,validateSchema3Snapshot} from './layout-prototype.mjs';
import {packSchema3Operation} from './wire-prototype.mjs';

const canonical=value=>JSON.stringify(cloneBoundedSyncJson(value));
const same=(a,b)=>canonical(a)===canonical(b);

// Only propose a bijective mapping. A successful local repack alone cannot
// authorize changing the identity or position of a saved child.
export function planLayoutRepair(source,createModel){
 try{return matchLayout(validateSchema3Snapshot(source),createModel);}
 catch{return null;} // An invalid or oversized reconciliation must stay pending.
}
// A heading key contains its ancestor titles. One rename can therefore
// replace a whole branch of keys. Only map that branch, never a surviving
// key to another row. Duplicate titles elsewhere have no bearing on it.
function matchOutline(old,current,keys){
 const oldKeys=new Set(old.map(r=>r.key)),newKeys=new Set(current.map(r=>r.key));
 const renamed=old.findIndex((r,i)=>r.title!==current[i].title);
 const branch=new Set();
 if(renamed>=0){
  const from=old[renamed],to=current[renamed];
  if(old.some((r,i)=>i!==renamed&&(r.title===from.title||r.title===to.title)))return false;
  // An empty parent provides no section evidence. Require multiple named
  // child anchors, with their membership and evidence rechecked below.
  if(from.evidence.startsWith('0:')&&new Set(old.filter(r=>r.parent===from.key).map(r=>r.title)).size<2)return false;
 }
 const siblings=new Set();
 for(let i=0;i<old.length;i++){
  const a=old[i],b=current[i];
  if(a.level!==b.level||a.evidence!==b.evidence||(keys.get(a.parent)??a.parent)!==b.parent)return false;
  if(i!==renamed&&a.title!==b.title)return false;
  if(i===renamed||branch.has(a.parent)){
   if(newKeys.has(a.key)||oldKeys.has(b.key))return false;
   const sibling=JSON.stringify([a.parent,a.title]);
   if(siblings.has(sibling))return false;
   siblings.add(sibling);
   branch.add(a.key);
   keys.set(a.key,b.key);
  }else if(a.key!==b.key)return false;
 }
 return true;
}
function matchLayout(source,createModel){
 const target=validateSchema3Snapshot({...source,...createModel().reconcile(structuredClone(source))});
 const keys=new Map(),notes=new Set();
 if(Object.keys(source.structures).length!==Object.keys(target.structures).length)return null;
 for(const [note,old] of Object.entries(source.structures)){
  const current=target.structures[note];
  if(!current||old.length!==current.length)return null;
  if(same(old,current))continue;
  if(!matchOutline(old,current,keys))return null;
  notes.add(note);
 }
 const map=id=>keys.get(id)??id;
 const seen=new Set(),affected=[];
 for(const [key,old] of Object.entries(source.groups)){
  const nextKey=map(key),next=target.groups[nextKey];
  if(!next||seen.has(nextKey)||next.note!==old.note||next.points.length!==old.points.length)return null;
  seen.add(nextKey);
  const points=new Map(next.points.map(point=>[point.id,point]));
  for(const point of old.points){
   const mapped=points.get(map(point.id));
   if(!mapped||mapped.x!==point.x||mapped.y!==point.y)return null;
   points.delete(mapped.id);
  }
  if(key!==nextKey||!same(old,next)||notes.has(old.note))affected.push(nextKey);
 }
 if(!affected.length||seen.size!==Object.keys(target.groups).length||!probeSchema3Snapshot(target,createModel).ok)return null;
 const removed=Object.keys(source.groups).filter(key=>!Object.hasOwn(target.groups,key));
 if(removed.length+affected.length>CAUSAL_PROTOTYPE_LIMITS.changes)return null;
 return {target,affected};
}

// A single successor carries every affected sibling group and every group
// sharing the changed outline. Superseded keys are tombstoned in the same edit.
export function repairOperation(source,target,affected,record,id){
 const changes=Object.keys(source.groups).filter(key=>!Object.hasOwn(target.groups,key)).map(group=>({group,value:null}));
 for(const group of affected){
  const value=target.groups[group];
  changes.push({group,value:{schemaVersion:3,record:value,structures:value.note?{[value.note]:target.structures[value.note]}:{}}});
 }
 return packSchema3Operation({vault:record.vault,id,parents:[record.id],changes});
}
