import {syncContentHash} from './persistence-prototype.mjs';
import {cloneBoundedSyncJson} from './causal-prototype.mjs';
import {scopeRelativePath} from './scope-contract.mjs';
const canonical=v=>JSON.stringify(cloneBoundedSyncJson(v));
export async function createGraphBasis({files,nodes,compatibility}){
 const paths=[...new Set(files.map(f=>typeof f==='string'?f:f.path))].sort();if(paths.some(p=>!scopeRelativePath(p)||! /\.md$/i.test(p)))throw Error('graph-basis-path');
 const folds=new Map();for(const p of paths){const folded=p.normalize('NFC').toLowerCase();if(folds.has(folded)&&folds.get(folded)!==p)throw Error('graph-path-collision');folds.set(folded,p);}
 const shape=nodes.map(n=>[n.id,n.kind,n.parent??null,Math.round((n.r??n.radius??0)*1e8)/1e8]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 const entries=[];for(const path of paths){const outline=nodes.filter(n=>n.path===path).map(n=>[n.id,n.kind,n.parent??null,n.title??null]).sort((a,b)=>a[0]<b[0]?-1:1);entries.push({path,structureHash:await syncContentHash(canonical(outline))});}
 return {version:1,files:entries,geometryHash:await syncContentHash(canonical([compatibility,shape]))};
}
export function validateGraphBasis(v){
 if(!v||Object.keys(v).sort().join(',')!=='files,geometryHash,version'||v.version!==1||!Array.isArray(v.files)||v.files.length>5000||!/^[a-f0-9]{64}$/.test(v.geometryHash))throw Error('graph-basis');
 const paths=new Set();for(const f of v.files){if(!f||Object.keys(f).sort().join(',')!=='path,structureHash'||!scopeRelativePath(f.path)||!/\.md$/i.test(f.path)||!/^[a-f0-9]{64}$/.test(f.structureHash)||paths.has(f.path))throw Error('graph-basis-file');paths.add(f.path);}
 return cloneBoundedSyncJson(v);
}
export function compareGraphBasis(local,shared){
 validateGraphBasis(local);validateGraphBasis(shared);
 const a=new Map(local.files.map(f=>[f.path,f.structureHash])),b=new Map(shared.files.map(f=>[f.path,f.structureHash]));
 const missing=[...b.keys()].filter(p=>!a.has(p)),extra=[...a.keys()].filter(p=>!b.has(p));
 if(missing.length)return {kind:'waiting',missing,extra,reason:'waiting-note'};
 if(extra.length||[...b].some(([p,h])=>a.get(p)!==h)||local.geometryHash!==shared.geometryHash)return {kind:'incompatible',missing,extra,reason:'graph-incompatible'};
 return {kind:'compatible',missing:[],extra:[]};
}
