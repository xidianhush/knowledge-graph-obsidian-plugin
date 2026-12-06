import assert from 'node:assert/strict';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';
import {createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
import {cloneBoundedSyncJson} from '../src/sync/causal-prototype.mjs';
import {syncContentHash} from '../src/sync/persistence-prototype.mjs';
const vault='a'.repeat(32),id=n=>n.toString(16).padStart(32,'0'),empty={schemaVersion:3,revision:0,groups:{},structures:{}};
async function check(count,large,reason){
 const contract=createScopeContract(large?{include:Array(1700).fill('x'.repeat(1024))}:{});
 const basis=await createGraphBasis({files:[],nodes:[],compatibility:contract.compatibility}),root={protocol:1,kind:'scope',vault,id:id(1),parents:[],contract,checkpoint:empty,graphBasis:basis,intent:'user',origin:null};
 const body=JSON.stringify(cloneBoundedSyncJson(root)),hash=await syncContentHash(body),buffer=new TextEncoder().encode(body).buffer;
 let writes=0;const dir='Knowledge Map Sync/scoped-v1/'+vault+'/ops',files=new Map(Array.from({length:count},(_,n)=>[dir+'/'+root.id+'.'+hash+'.'+id(n+100)+'.json',buffer]));
 const adapter={async stat(p){return files.has(p)?{type:'file',size:files.get(p).byteLength}:(p===dir||dir.startsWith(p+'/'))?{type:'folder'}:null;},async list(){return {files:[...files.keys()],folders:[]};},async readBinary(p){return files.get(p);},async writeBinary(p,b){writes++;files.set(p,b);},async mkdir(){}};
 const h=createScopedHistory(adapter,vault),next={...root,id:id(2)};let result;
 try{result=await h.writeRecord(next);}catch(e){result={kind:'threw',reason:e.message};}
 assert.equal(result.kind,'held',reason+' must hold before a shared write');
 assert.equal(writes,0);assert.equal(files.size,count);assert.equal((await h.scan()).blockers.length,0);
}
await check(1024,false,'file budget');await check(19,true,'byte budget');
console.log('Prospective attempt and byte budgets refuse publication before mutation, retaining scan/export access.');
