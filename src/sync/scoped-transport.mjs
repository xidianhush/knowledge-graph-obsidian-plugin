import {cloneBoundedSyncJson,CAUSAL_PROTOTYPE_LIMITS as limits} from './causal-prototype.mjs';
import {syncContentHash} from './persistence-prototype.mjs';
import {validateScopedRecord} from './scoped-wire.mjs';
import {randomSyncOperationId} from './author-prototype.mjs';
const pattern=/^([a-f0-9]{32})\.([a-f0-9]{64})\.([a-f0-9]{32})\.json$/,enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const canonical=r=>JSON.stringify(cloneBoundedSyncJson(r,{maxBytes:limits.recordBytes}));
export function createScopedHistory(adapter,vault,{nextId=randomSyncOperationId,onWrite=(path,folder,fn)=>fn()}={}){
 if(!/^[a-f0-9]{32}$/.test(vault))throw Error('scoped-vault');
 const directory='Knowledge Map Sync/scoped-v1/'+vault+'/ops';
 // Cache only canonical text validated by this instance, never a mutable
 // record, file metadata, partial-write decision or review outcome.
 let verified=new Map(),cacheStats={entries:0,bytes:0,hits:0};
 async function scan({intent,captureRaw=false}={}){
  const previous=verified,next=new Map();
  let bytes=0,hits=0;
  const stat=await adapter.stat(directory);if(stat&&stat.type!=='folder')throw Error('scoped-directory');
  const listing=stat?await adapter.list(directory):{files:[],folders:[]};if(listing.folders.length||listing.files.length>limits.operations||new Set(listing.files).size!==listing.files.length)throw Error('scoped-file-budget');
  const complete=new Map(),partial=[],blockers=[],inventory=[],rawContents=[];let total=0;
  for(const name of [...listing.files].sort()){
   if(!name.startsWith(directory+'/')||/[\/\\:\u0000-\u001f]/.test(name.slice(directory.length+1)))throw Error('scoped-file-path');
   const match=pattern.exec(name.slice(directory.length+1)),info=await adapter.stat(name);
   if(!info||info.type!=='file'||!Number.isSafeInteger(info.size)||info.size<0||info.size>limits.recordBytes||(total+=info.size)>limits.totalBytes)throw Error('scoped-file-budget');
   const raw=new Uint8Array(await adapter.readBinary(name));if(raw.length!==info.size)throw Error('scoped-file-changed');
   if(captureRaw){const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(b=>b.toString(16).padStart(2,'0')).join(''),hex=[];for(let n=0;n<raw.length;n+=4096)hex.push([...raw.slice(n,n+4096)].map(b=>b.toString(16).padStart(2,'0')).join(''));rawContents.push({name,hash,hex});}
   let text;try{text=dec.decode(raw);}catch{const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(b=>b.toString(16).padStart(2,'0')).join('');inventory.push({name,hash,bytes:raw.length});blockers.push({name,reason:'scoped-invalid-utf8'});continue;}
   const hash=await syncContentHash(text);inventory.push({name,hash,bytes:raw.length});
   if(!match){blockers.push({name,reason:'scoped-unknown-file'});continue;}
   const [,id,expected]=match,key=id+'.'+expected;
   if(hash!==expected){partial.push({name,id,expected,text,key});continue;}
   try{
    // Always parse into a fresh object. A hit also requires today's bytes
    // to pass the normal file budget, decoding and filename digest checks.
    const hit=previous.get(key)===text;
    const record=hit?JSON.parse(text):validateScopedRecord(JSON.parse(text),{vault});
    if(!hit&&(record.id!==id||canonical(record)!==text))throw Error('scoped-canonical');
    if(hit)hits++;
    if(!complete.has(key))complete.set(key,{record,text,hash});
    if(!next.has(key)&&next.size<128&&bytes+raw.length<=4*1024*1024){
     next.set(key,text);bytes+=raw.length;
    }
   }
   catch(e){blockers.push({name,reason:e.message});}
  }
  const intended=intent?canonical(intent):null,intendedHash=intended?await syncContentHash(intended):null;
  for(const p of partial){const full=complete.get(p.key);if(full&&full.text.startsWith(p.text))continue;blockers.push({name:p.name,reason:'scoped-unverified-partial',ownPrefix:!!intended&&intent.id===p.id&&intendedHash===p.expected&&intended.startsWith(p.text)});}
  const fingerprint=await syncContentHash(JSON.stringify(inventory));
  verified=next;cacheStats={entries:next.size,bytes,hits};
  return {...(captureRaw?{rawContents}:{}),records:[...complete.values()].map(x=>x.record),inventory,blockers,fingerprint,canonicalFiles:new Map([...complete.values()].map(x=>[x.record.id,x.hash]))};
 }
 async function writeRecord(record,{canContinue=()=>true,expectedFingerprint=null}={}){
  const checked=validateScopedRecord(record,{vault}),text=canonical(checked),hash=await syncContentHash(text),before=await scan({intent:checked});
  if(expectedFingerprint!==null&&before.fingerprint!==expectedFingerprint)return {kind:'held',reason:'scoped-input-changed'};
  if(before.blockers.some(b=>!b.ownPrefix))return {kind:'held',reason:'scoped-input-blocked'};
  const existing=before.records.find(r=>r.id===checked.id);if(existing)return canonical(existing)===text?{kind:'written',existing:true}:{kind:'held',reason:'scoped-id-conflict'};
  if(before.inventory.length>=limits.operations||before.inventory.reduce((n,r)=>n+r.bytes,0)+enc.encode(text).length>limits.totalBytes)return {kind:'held',reason:'scoped-write-budget'};
  if(!canContinue())return {kind:'held',reason:'scoped-view-changed'};
  let folder='';for(const p of directory.split('/')){folder=folder?folder+'/'+p:p;if(!canContinue())return {kind:'held',reason:'scoped-view-changed'};if(!await adapter.stat(folder)){const path=folder;try{await onWrite(path,true,()=>adapter.mkdir(path));}catch(e){if((await adapter.stat(path))?.type!=='folder')throw e;}}}
  let name;for(let n=0;n<8;n++){name=directory+'/'+checked.id+'.'+hash+'.'+nextId()+'.json';if(!await adapter.stat(name))break;name=null;}if(!name)return {kind:'held',reason:'scoped-attempt-budget'};
  if(!canContinue())return {kind:'held',reason:'scoped-view-changed'};
  if(expectedFingerprint!==null){const latest=await scan({intent:checked});if(latest.fingerprint!==expectedFingerprint||!canContinue())return {kind:'held',reason:'scoped-input-changed'};}
  await onWrite(name,false,()=>adapter.writeBinary(name,enc.encode(text).buffer));
  const after=await scan({intent:checked});if(after.blockers.length||!after.records.some(r=>r.id===checked.id&&canonical(r)===text))return {kind:'held',reason:'scoped-write-unverified'};
  return {kind:'written'};
 }
 return {directory,scan,writeRecord,cacheInfo:()=>({...cacheStats})};
}
