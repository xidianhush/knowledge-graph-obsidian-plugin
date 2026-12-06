// Real disk and process interruption; power-loss durability and iPad are not inferred.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createDurableSyncSession} from '../src/sync/persistence-prototype.mjs';
import {createScopedRuntime} from '../src/sync/scoped-runtime.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';
import {createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
import {openObsidianSyncDevice,createDeviceBoundPrivateStore} from '../src/sync/obsidian-host-prototype.mjs';
import {createNodeSyncStore} from './sync-node-store.mjs';
import {testLockManager} from './sync-host-test-helpers.mjs';
const script=fileURLToPath(import.meta.url),root=fileURLToPath(new URL('../',import.meta.url)),vault='a'.repeat(32),pluginId='scope-process';
const snapshot={schemaVersion:3,revision:0,groups:{},structures:{}},contract=createScopeContract({include:['Synthetic/**']});
const model=()=>({keys:()=>[],apply:()=>({restored:0,skipped:0}),reconcile:s=>s}),basis=await createGraphBasis({files:[],nodes:[],compatibility:contract.compatibility});
async function run(dir,fault){
 await fsp.mkdir(dir,{recursive:true});const local=path.join(dir,'device.json');
 const app={loadLocalStorage:k=>fs.existsSync(local)?JSON.parse(fs.readFileSync(local,'utf8'))[k]??null:null,saveLocalStorage(k,v){const all=fs.existsSync(local)?JSON.parse(fs.readFileSync(local,'utf8')):{};all[k]=v;fs.writeFileSync(local,JSON.stringify(all));}};
 const device=await openObsidianSyncDevice({app,pluginId,locks:testLockManager()});if(!device.state().connection)await device.connect(vault);
 const backing=createNodeSyncStore(path.join(dir,'private')),privateStore=createDeviceBoundPrivateStore({store:backing,device,vault}),sharedStore=createNodeSyncStore(path.join(dir,'old'));
 const base=createDurableSyncSession({vault,installation:device.state().installation,privateStore,sharedStore,createModel:model});await base.open();
 if(!base.state().initialized)await base.initialize({records:[],appliedIds:[],localBaseline:snapshot,source:'explicit-empty'});
 const shared=path.join(dir,'shared'),target=p=>path.join(shared,...p.split('/'));
 const adapter={async stat(p){try{const s=await fsp.stat(target(p));return {type:s.isDirectory()?'folder':'file',size:s.size};}catch(e){if(e.code==='ENOENT')return null;throw e;}},
 async list(p){const rows=await fsp.readdir(target(p),{withFileTypes:true});return {files:rows.filter(r=>r.isFile()).map(r=>p+'/'+r.name),folders:rows.filter(r=>r.isDirectory()).map(r=>p+'/'+r.name)};},
 async readBinary(p){const b=await fsp.readFile(target(p));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);},
 async mkdir(p){await fsp.mkdir(target(p),{recursive:true});},async writeBinary(p,b){await fsp.writeFile(target(p),new Uint8Array(b),{flag:'wx'});}};
 const history=createScopedHistory(adapter,vault),runtime=await createScopedRuntime({session:base,privateStore,history,vault,installation:device.state().installation,prepareScope:async()=>({graphBasis:basis,createModel:model}),getEpoch:()=>0,checkpoint:async p=>{if(p===fault)process.exit(71);}});
 const s=runtime.scoped;
 if(!s.state().accepted&&!s.state().pending)await s.stageScope(contract,{snapshot,graphBasis:basis,intent:'user'});
 if(s.state().pending)assert.equal((await s.publish()).kind,'accepted');
 assert.equal(s.state().pending,null);assert.deepEqual(s.state().accepted.contract,contract);
 assert.equal((await history.scan()).records.length,1,'retry must reuse the durable logical decision');
 const identity=device.state().installation;await runtime.session.close();return identity;
}
if(process.argv[2]==='--child'){await run(process.argv[3],process.argv[4]);process.exit(0);}
const base=path.join(root,'.local/shared-scope-20261202/process');await fsp.mkdir(base,{recursive:true});
const evidence=await fsp.mkdtemp(path.join(base,'run-')),results=[];
for(const point of ['scoped:after-intent','scoped:after-write','scoped:before-accept','scoped:after-accept']){
 const dir=path.join(evidence,point.split(':')[1]);const first=spawnSync(process.execPath,[script,'--child',dir,point],{encoding:'utf8',timeout:30000});
 assert.equal(first.status,71,first.stderr||point);
 const before=JSON.parse(fs.readFileSync(path.join(dir,'device.json'),'utf8'));
 const second=spawnSync(process.execPath,[script,'--child',dir,'none'],{encoding:'utf8',timeout:30000});assert.equal(second.status,0,second.stderr);
 const oldIdentity=before[pluginId+':sync-v2:device']?.installation;assert.match(oldIdentity,/^[a-f0-9]{32}$/);assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'device.json'),'utf8'))[pluginId+':sync-v2:device'].installation,oldIdentity);
 results.push(point);
}
await fsp.writeFile(path.join(evidence,'verification.json'),JSON.stringify({pass:true,results,scope:'Real filesystem, authenticated private journal, fresh process retries; no power-loss or native device claim'},null,2));
console.log(JSON.stringify({pass:true,evidence,results}));
