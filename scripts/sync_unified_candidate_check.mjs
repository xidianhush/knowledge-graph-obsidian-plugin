import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {buildKnowledgeMapUnifiedCandidate} from './build_sync_a3_probe.mjs';
import {graphHostBundle} from './build.mjs';
import {createLayoutStore} from '../dist/graph-core.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {testLocalApp,testLockManager} from './sync-host-test-helpers.mjs';
const root=process.cwd(),real=buildKnowledgeMapUnifiedCandidate(root,graphHostBundle);new vm.Script(real.main);
assert.ok(real.build.modules.some(m=>m.file==='src/sync/auto-publish-queue.mjs'));assert.ok(real.build.modules.some(m=>m.file==='src/sync/connection-registry.mjs'));
const fake=`const buildVaultGraph=()=>{},decodeGraphPayload=()=>{},createLayoutModel=()=>{},createLayoutStore=G,validateGraphSettings=v=>JSON.parse(JSON.stringify(V(v))),kgT=x=>x,kgI18nRegister=()=>{},kgI18nSetPreference=()=>{};
module.exports=class{async onload(){this.savedData=await this.loadData();this.layoutStore=this.vaultLayoutDriver.store;this.layoutEpoch=0;}async loadData(){return JSON.parse(raw.value);}async saveData(v){raw.value=JSON.stringify(v);}onunload(){}};`;
const built=buildKnowledgeMapUnifiedCandidate(root,fake),app=testLocalApp();let external={settings:{language:'zh'},pipeline:{},ui:{keep:'yes'},unknown:23};
app.vault={configDir:'.obsidian',adapter:{async stat(){return {type:'file',size:Buffer.byteLength(raw.value)};},async read(){return raw.value;},async process(p,fn){raw.value=fn(raw.value);},on(){return {};},offref(){}}};
const raw={value:JSON.stringify(external)},context={module:{exports:{}},require:()=>({Notice:class{}}),console,structuredClone,TextEncoder,TextDecoder,crypto,Uint8Array,navigator:{locks:testLockManager()},G:createLayoutStore,V:validateTestSettings,raw};
app.vault.on=()=>({});app.vault.offref=()=>{};
vm.runInNewContext(built.main,context);const plugin=new context.module.exports();plugin.app=app;plugin.manifest={id:'knowledge-map-sync-unified'};plugin.registerEvent=()=>{};
await plugin.onload();assert.equal(app.writes(),0);assert.equal(plugin.syncHost.state().status,'unselected');await plugin.saveGraphSettings({settings:{language:'en'},pipeline:{}});assert.equal(JSON.parse(raw.value).unknown,23);assert.equal(JSON.parse(raw.value).settings.language,'en');await plugin.syncSaveUi('legend','false');assert.equal(JSON.parse(raw.value).ui.keep,'yes');assert.equal(JSON.parse(raw.value).ui.legend,'false');await plugin.onExternalSettingsChange();assert.equal(app.writes(),0);await plugin.syncHost.close();
assert.ok(plugin.layoutEpoch>0,'applying changed settings must invalidate the old graph epoch');
const p2=new context.module.exports();p2.app=app;p2.manifest=plugin.manifest;p2.registerEvent=()=>{};await p2.onload();const originalProcess=app.vault.adapter.process;
app.vault.adapter.process=async(path,fn)=>{raw.value=JSON.stringify({...JSON.parse(raw.value),unknown:'arrived during save'});return originalProcess(path,fn);};
await assert.rejects(p2.saveGraphSettings({settings:{language:'zh'},pipeline:{}}),/config-changed/);assert.equal(JSON.parse(raw.value).unknown,'arrived during save');app.vault.adapter.process=originalProcess;
const uiContext={console};vm.runInNewContext(await fs.readFile('src/adapters/obsidian-native.js','utf8')+'\nthis.ui=createNativeUiStorage;',uiContext);let routed=false;await uiContext.ui({savedData:{ui:{}},saveData:()=>{throw Error('bypass');},syncSaveUi:async()=>{routed=true;}}).set('legend','true');assert.equal(routed,true);await p2.syncHost.close();
raw.value='null';app.vault.adapter.stat=async()=>null;const p3=new context.module.exports();p3.app=app;p3.manifest=plugin.manifest;p3.registerEvent=()=>{};await p3.onload();await p3.saveGraphSettings({settings:{language:'en'},pipeline:{}});assert.equal(JSON.parse(raw.value).settings.language,'en');assert.ok(p3.graphSettings);await p3.syncHost.close();
let leafWake;app.workspace={on:(event,fn)=>{if(event==='active-leaf-change')leafWake=fn;return {};}};
const p4=new context.module.exports();p4.app=app;p4.manifest=plugin.manifest;p4.registerEvent=()=>{};const listeners=[];p4.registerDomEvent=(target,event,fn)=>listeners.push({target,event,fn});await p4.onload();
const originalExportEvent=p4.syncHost.isExportEvent;p4.syncHost.isExportEvent=path=>path==='QA Backups';assert.equal(p4.vaultLayoutDriver.isTransportEvent('QA Backups',null,'create',true),true);assert.equal(p4.vaultLayoutDriver.isTransportEvent('QA Backups',null,'delete',true),false);assert.equal(p4.vaultLayoutDriver.isTransportEvent('QA Backups',null,'rename',true),false);assert.equal(p4.vaultLayoutDriver.isTransportEvent('QA Backups/note.md',null,'create',false),false);p4.syncHost.isExportEvent=originalExportEvent;
const exportEventAgain=p4.syncHost.isExportEvent;p4.syncHost.isExportEvent=path=>path==='Backup.md';assert.equal(p4.vaultLayoutDriver.isTransportEvent('Backup.md',null,'create',false),false);p4.syncHost.isExportEvent=exportEventAgain;
const element=()=>({style:{},dataset:{},setAttribute(){},append(){},prepend(){},addEventListener(){},removeEventListener(){},remove(){},getBoundingClientRect:()=>({height:0})});
const doc={hidden:false,defaultView:{requestAnimationFrame:()=>0,cancelAnimationFrame(){}},createElement:element},view={contentEl:{...element(),ownerDocument:doc,getClientRects:()=>[{}]},host:element(),closed:false};let wakes=0;p4.syncHost.resumePublication=async()=>{wakes++;return {kind:'held'};};p4.vaultLayoutDriver.graphReady(view,{},0);await p4.syncHost.settled();const baseline=wakes;
assert.equal(typeof leafWake,'function');assert.deepEqual(listeners.map(x=>x.event).sort(),['focus','visibilitychange']);for(const l of listeners)l.fn();leafWake();assert.equal(wakes,baseline+3);
const view2={...view};p4.vaultLayoutDriver.graphReady(view2,{},0);assert.equal((await p4.syncHost.previewJoin()).reason,'graph-unavailable');p4.vaultLayoutDriver.graphClosed(view2);assert.equal((await p4.syncHost.previewJoin()).reason,'join-not-required');await p4.syncHost.close();
// SYNC-UX-A3: the formal candidate bundles the easy panel and its orchestration deps.
assert.ok(real.build.modules.some(m=>m.file==='src/sync/obsidian-easy-settings.mjs'));
assert.ok(real.build.modules.some(m=>m.file==='src/sync/easy-sync-setup.mjs'));
assert.ok(real.build.modules.some(m=>m.file==='src/sync/default-layout-bootstrap.mjs'));
const entrySource=await fs.readFile('src/sync/obsidian-unified-entry.js','utf8');
assert.ok(entrySource.includes('mountObsidianEasySettings({container:tab.containerEl'),'settings tab must mount the easy panel');
// Startup watchdog: onload must never await the first projection read past a
// fixed deadline, otherwise Obsidian reports "taking long to load".
assert.ok(entrySource.includes('const STARTUP_DEADLINE_MS='),'startup deadline must be bounded');
assert.ok(entrySource.includes('const settleStartup='),'startup wait must be implemented');
assert.ok(entrySource.includes('await settleStartup(host.effective(),STARTUP_DEADLINE_MS)'),'onload must use the bounded wait');
assert.ok(real.main.includes('settleStartup'),'bundle must include the startup watchdog');
// SYNC-UX-A3: pre-join shared-folder events wake a coalesced, authorized-only resume.
let easyClock=0,easyTid=0;const easyTimers=new Map();
const fakeWin={setTimeout:(fn,ms)=>{const id=++easyTid;easyTimers.set(id,{fn,at:easyClock+ms});return id;},clearTimeout:id=>{easyTimers.delete(id);}};
const advanceEasy=ms=>{easyClock+=ms;for(const[id,t]of[...easyTimers])if(t.at<=easyClock){easyTimers.delete(id);t.fn();}};
const flushEasy=()=>new Promise(resolve=>setImmediate(resolve));
const easyHandlers={};app.vault.on=(event,fn)=>{easyHandlers[event]=fn;return{};};
app.workspace={on:()=>({}),containerEl:{ownerDocument:{defaultView:fakeWin}}};
const p5=new context.module.exports();p5.app=app;p5.manifest=plugin.manifest;p5.registerEvent=()=>{};await p5.onload();
const eventEpoch=p5.syncHost.state().externalEpoch;
let easyCalls=0;p5.syncHost.resumeEasySync=async()=>{easyCalls++;return{kind:'ready'};};
easyHandlers.create({path:'Knowledge Map Sync/bootstrap-v1/71e90242bea19488f2a16c60f78fcabc/a.json'},null);
assert.equal(p5.syncHost.state().externalEpoch,eventEpoch+1,'Classify the event while the original write is still active');
advanceEasy(300);await flushEasy();
assert.equal(p5.syncHost.state().externalEpoch,eventEpoch+1,'Delayed observation must not invalidate the same event twice');
assert.equal(easyCalls,0,'unauthorized device must not auto-resume on shared events');
app.saveLocalStorage(plugin.manifest.id+':easy-sync-v1','sealed-authorization');
for(let i=0;i<5;i++)easyHandlers.modify({path:'Knowledge Map Sync/attempts-v1/71e90242bea19488f2a16c60f78fcabc/ops/op.json'},null);
assert.equal(p5.syncHost.state().externalEpoch,eventEpoch+6,'Do not lose a peer event before the last event in a burst');
advanceEasy(300);await flushEasy();assert.equal(easyCalls,1,'a burst of shared events coalesces to one resume');
easyHandlers.create({path:'Knowledge Map Sync/attempts-v1/71e90242bea19488f2a16c60f78fcabc/ops/op2.json'},null);
advanceEasy(300);await flushEasy();assert.equal(easyCalls,2,'a later separate event resumes again');
easyHandlers.modify({path:'notes/a.md'},null);advanceEasy(300);await flushEasy();assert.equal(easyCalls,2,'non-transport events are ignored');
await p5.syncHost.close();
await fs.mkdir('.local/sync-016/unified/u3',{recursive:true});await fs.writeFile('.local/sync-016/unified/u3/candidate-check.json',JSON.stringify({pass:true,checks:11,build:real.build},null,2));console.log('Unified candidate: entry/build/config/HUD/fresh-file/foreground wake and easy-panel bundling/coalesced authorized transport wake contracts passed (11).');

// Save and apply must retain the requested scope across a publication review.
for(const outcome of ['accepted','cancelled','held','closed']){
 const p=new context.module.exports();let saves=0,reviews=0,live=true;
 p.syncHost={saveSettings:async value=>{saves++;assert.deepEqual(Array.from(value.pipeline.config.include),['Projects/**']);return saves===1?{kind:'held',reason:'publication-review-required'}:{kind:'saved'};}};
 p.syncSettingsPanel={reviewForSave:async()=>{reviews++;if(outcome==='closed')live=false;return {kind:outcome==='closed'?'accepted':outcome,reason:'publication-review-changed'};}};
 const work=p.saveGraphSettings({settings:{language:'en'},pipeline:{config:{include:['Projects/**']}}},{review:true,isCurrent:()=>live});
 if(outcome==='held')await assert.rejects(work,/publication-review-changed/);
 else assert.equal((await work).kind,outcome==='accepted'?'saved':'cancelled');
 assert.equal(reviews,1);assert.equal(saves,outcome==='accepted'?2:1);
}
console.log('Save review continuation: accepted/cancelled/stale/closed passed');
