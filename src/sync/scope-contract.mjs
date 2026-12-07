import {cloneBoundedSyncJson} from './causal-prototype.mjs';
const defaults={leaf_radius:1,level_ratio:1.5,padding:1.12,size_exponent:0.5,norm_root_radius:1000,start_angle:-90};
const array=(v,key)=>{if(!Array.isArray(v)||v.length>5000)throw Error('scope-'+key);return v;};
export function scopeRelativePath(path){return typeof path==='string'&&path.length>0&&path.length<=2048&&!/^(?:[A-Za-z]:|\/)/.test(path)&&!/[\\\u0000-\u001f]/.test(path)&&path.split('/').every(p=>p&&p!=='.'&&p!=='..');}
export function normalizeSharedScope(config={}){
 const out={version:1,include:array(config.include??['**'],'include'),exclude:array(config.exclude??[],'exclude'),exclude_notes:array(config.exclude_notes??[],'exclude-notes'),remap:array(config.remap??[],'remap')};
 if(!out.include.length)throw Error('scope-include-empty');
 for(const key of ['include','exclude','exclude_notes'])if(!out[key].every(v=>typeof v==='string'&&v.length&&v.length<=2048))throw Error('scope-pattern');
 for(const r of out.remap)if(!r||Object.keys(r).sort().join(',')!=='from,to'||!scopeRelativePath(r.from)||!scopeRelativePath(r.to))throw Error('scope-remap');
 if(Object.hasOwn(config,'exclude_rules')){
  out.exclude_rules=array(config.exclude_rules,'rules');
  for(const r of out.exclude_rules){if(!r||!['folder','note','heading'].includes(r.kind)||!scopeRelativePath(r.path))throw Error('scope-rule');
   const allowed=r.kind==='heading'?['kind','path','headingPath','occurrence','guard']:['kind','path'];
   if(Object.keys(r).some(k=>!allowed.includes(k)))throw Error('scope-rule-field');
   if(r.kind==='heading'&&(!Array.isArray(r.headingPath)||!r.headingPath.length||!r.headingPath.every(v=>typeof v==='string'&&v.trim())||!Number.isSafeInteger(r.occurrence)||r.occurrence<1||r.guard!==undefined&&!/^[a-f0-9]{8}$/.test(r.guard)))throw Error('scope-heading');
  }
 }
 return cloneBoundedSyncJson(out);
}
export function createScopeContract(config={}){
 const layout={...defaults,...config.layout};for(const key of Object.keys(defaults))if(typeof layout[key]!=='number'||!Number.isFinite(layout[key])||key!=='start_angle'&&layout[key]<=0)throw Error('scope-layout');
 return cloneBoundedSyncJson({scope:normalizeSharedScope(config),compatibility:{version:1,parser:'atx-empty-v2',layout:Object.fromEntries(Object.keys(defaults).map(k=>[k,layout[k]]))}});
}
export function applySharedScope(config,contract){
 const checked=createScopeContract({...contract.scope,layout:contract.compatibility.layout});if(JSON.stringify(checked)!==JSON.stringify(cloneBoundedSyncJson(contract)))throw Error('scope-contract');
 const next={...config};for(const k of ['include','exclude','exclude_notes','remap','exclude_rules']){delete next[k];if(Object.hasOwn(checked.scope,k))next[k]=structuredClone(checked.scope[k]);}return next;
}
