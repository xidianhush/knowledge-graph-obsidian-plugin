import {syncContentHash} from './persistence-prototype.mjs';
import {cloneBoundedSyncJson} from './causal-prototype.mjs';
const canonical=x=>JSON.stringify(cloneBoundedSyncJson(x));
export async function legacyScopeManifest(scan,transport='attempts-v1'){
 if(scan.issue||scan.blockers?.length||scan.quarantined?.length)throw Error('scope-legacy-unverified');
 const records=[];for(const op of scan.records??[])records.push({id:op.id,hash:scan.canonicalFiles?.get(op.id)??await syncContentHash(canonical(op))});
 records.sort((a,b)=>a.id<b.id?-1:1);
 return {transport,records,sourceFingerprint:await syncContentHash(canonical(records))};
}
export async function checkLegacyScopeOrigin(origin,scan){
 if(!origin)return {kind:'compatible'};
 let found;try{found=await legacyScopeManifest(scan,origin.transport);}catch(e){return {kind:'blocked',reason:e.message};}
 const expected=new Map(origin.records.map(r=>[r.id,r.hash])),current=new Map(found.records.map(r=>[r.id,r.hash]));
 if([...current].some(([id,h])=>!expected.has(id)||expected.get(id)!==h))return {kind:'blocked',reason:'scope-legacy-new-work'};
 if([...expected.keys()].some(id=>!current.has(id)))return {kind:'waiting',reason:'scope-legacy-input-missing'};
 if(found.sourceFingerprint!==origin.sourceFingerprint)return {kind:'blocked',reason:'scope-legacy-origin-invalid'};
 return {kind:'compatible'};
}
export async function planScopedMigration({legacyScan,localContract,localLayout}){
 return {sourceFingerprint:(await legacyScopeManifest(legacyScan)).sourceFingerprint,origin:await legacyScopeManifest(legacyScan),proposal:{contract:structuredClone(localContract),checkpoint:structuredClone(localLayout)},reviewRequired:false};
}
