export function validScopeProvenance(p){return !!p&&typeof p==='object'&&!Array.isArray(p)&&p.version===1&&['scopeEdited','layoutEdited','restored','uncertain'].every(key=>typeof p[key]==='boolean');}
export function classifyLocalScopeWork(evidence={}){
 const p=evidence.provenance;if(evidence.healthy!==true||!/^[a-f0-9]{32}$/.test(evidence.installation??''))return {kind:'unknown',reasons:['private-state-unverified']};
 if(evidence.draft||evidence.pending||p?.scopeEdited||p?.layoutEdited||p?.restored)return {kind:'worked',reasons:['local-work']};
 if(evidence.fresh!==true||!validScopeProvenance(p)||p.uncertain)return {kind:'unknown',reasons:['origin-unverified']};
 return {kind:'pristine',reasons:[]};
}
export function decideScopeJoin({localWork,discovery,sharedPlan,localEquivalent={}}={}){
 if(!discovery?.verified)return {kind:'wait',reason:'shared-scan-unverified'};
 if(discovery.candidates>1)return {kind:'review',reason:'multiple-shared-sources'};
 if(sharedPlan?.kind==='empty'&&discovery.candidates===0)return {kind:'initialize',reason:'neutral-bootstrap'};
 if(['waiting','blocked'].includes(sharedPlan?.kind))return {kind:'wait',reason:sharedPlan.reason??'shared-dependencies'};
 if(sharedPlan?.kind!=='candidate')return {kind:'review',reason:sharedPlan?.reason??'shared-choice'};
 if(localWork?.kind==='pristine'||localEquivalent.scope&&localEquivalent.layout&&localEquivalent.noPending)return {kind:'adopt',reason:'verified-shared-candidate'};
 return {kind:'review',reason:'local-work-review'};
}
