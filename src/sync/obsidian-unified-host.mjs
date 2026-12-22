import {prepareScopedRecovery} from './scoped-recovery.mjs';
import {createNoticeDedup} from './notice-dedup.mjs';
import {createScopedHistory} from './scoped-transport.mjs';
import {createScopedRuntime} from './scoped-runtime.mjs';
import {createScopeHostBridge} from './scoped-host-bridge.mjs';
import {openScopeOrigin,createPreScopeOrigin} from './scope-origin.mjs';
import {createScopeContract,applySharedScope} from './scope-contract.mjs';
import {deriveSyncAttention,classifySyncReason} from './sync-attention.mjs';
import {createSyncConnectionCatalog} from './connection-catalog.mjs';
import {createDefaultLayoutBootstrap,DEFAULT_LAYOUT_VAULT_ID} from './default-layout-bootstrap.mjs';
import {createEasySyncAuthorization} from './easy-sync-setup.mjs';
import {openSyncConnections} from './connection-registry.mjs';
import {createLifecycleDevice,createSyncLifecycle,exportRecoveryParts} from './connection-lifecycle-prototype.mjs';
import {verifyRecoveryExport} from './recovery-export.mjs';
import {readCompatibilityExport} from './local-work-prototype.mjs';
import {openRotationControl} from './rotation-control.mjs';
import {randomSyncOperationId} from './author-prototype.mjs';
import {packSchema3Operation} from './wire-prototype.mjs';
import {createDeviceBoundPrivateStore} from './obsidian-host-prototype.mjs';
import {createPrivateStoreBudget} from './private-store-budget-prototype.mjs';
import {createDurableSyncSession,syncContentHash} from './persistence-prototype.mjs';
import {createAttemptHistory} from './attempt-history-prototype.mjs';
import {createReadOnlyLayoutHistory} from './obsidian-shared-history.mjs';
import {createPrivateConfigProjection} from './private-config-prototype.mjs';
import {createSettingsCoordinator} from './settings-coordinator-prototype.mjs';
import {createAutoPublishQueue,createLayoutDraftPublisher} from './auto-publish-queue.mjs';
import {createLayoutActionAuthor} from './author-prototype.mjs';
import {cloneBoundedSyncJson} from './causal-prototype.mjs';
import {normalizeRestoreLayout,normalizeJoinLayout,projectCurrentJoinLayout,validateSchema3Snapshot,probeSchema3Snapshot,planSchema3Transactions,inspectSchema3History} from './layout-prototype.mjs';
import {readHistoricalLayout,reconcileLocalLayout,planHistoricalLayout,mergeHistoricalGroups,localLayoutChanged,validateUnjoinedLayoutEdit} from './historical-layout.mjs';
const copy=v=>cloneBoundedSyncJson(v),equal=(a,b)=>JSON.stringify(copy(a))===JSON.stringify(copy(b));
const layoutOf=v=>v.layoutOverrides??null,held=reason=>({kind:'held',reason});
function unwrap(r){return r?.kind==='completed'?unwrap(r.value):r;}
export async function createUnifiedSyncHost({app,pluginId,adapter,locks=globalThis.navigator?.locks,readSource,saveUnjoined,createStore,validateSettings,openBackend,getGraph,getEpoch,onData=()=>{},budgetLimits,scopeSupport=null,checkpoint=async()=>{}}={}){
  if([readSource,saveUnjoined,createStore,validateSettings,openBackend,getGraph,getEpoch,onData].some(fn=>typeof fn!=='function'))throw Error('unified-options');
 let registry=null,lifecycle=null,bundle=null,publisherQueue=null,rotation=null,rotationData=null,closed=false,freezing=false,error=null,externalEpoch=0,tail=Promise.resolve();
 const preparedGroupKeys=new WeakMap();
 const noticeDedup=scopeSupport?createNoticeDedup({readLocal:()=>app.loadLocalStorage(pluginId+':notice-dismiss-v1'),writeLocal:v=>app.saveLocalStorage(pluginId+':notice-dismiss-v1',v)}):null;
 const preScopeOrigin=scopeSupport?createPreScopeOrigin({app,pluginId,fresh:scopeSupport.fresh===true}):null;
 const joinTokens=new WeakMap(),reviews=new WeakMap(),historicalReviews=new WeakMap(),listeners=new Set(),exportTasks=new Map();let saveError=null,outcome=null,pathBasis=null,pathOverflow=false,structureWaiting=false,privateBudget=null;const pathChanges=[];
 let exportFolders=null,publicationWrite=null,sharedAttention=null,attentionBundle=null,scopeOrigin=null,scopeOriginFailure=null,scopeEditing=false,scopeEditVersion=0,scopeNotesEpoch=0;const scopeRestoreReviews=new WeakMap(),scopeReviews=new WeakMap(),structureEvents=[];
 function attention(state){return deriveSyncAttention(state,attentionBundle===bundle?sharedAttention:null);}
 let easyAuth=null;const easy={phase:'idle',reason:null,candidates:null,target:null};
 async function withExportFolders(destination,id,fn){
  if(typeof destination.location!=='string')return fn();
  const parts=destination.location.split('/'),folders=[];for(let n=1;n<=parts.length;n++)folders.push(parts.slice(0,n).join('/'));
  exportFolders=new Set([...folders,destination.location+'/'+id,destination.location+'/'+id+'/operations']);
  try{return await fn();}finally{exportFolders=null;}
 }
 async function inspectBudget(){if(!bundle){privateBudget=null;stateCache=null;return null;}const s=await bundle.quota.inspect();privateBudget={...s,triggers:['bytes','files','events'].filter(k=>s[k]>=s.limits['soft'+k[0].toUpperCase()+k.slice(1)]).concat(s.complete?[]:['incomplete'])};stateCache=null;return privateBudget;}
 // A soft byte/file/event limit only pauses shared publishing. Local saves must
 // keep working so the user can adjust settings and export a recovery backup.
 function budgetPaused(){const status=lifecycle?.state().status;const soft=privateBudget?.paused===true&&privateBudget?.hard!==true;return soft&&['paused','local-paused','ready','local-ready'].includes(status);}
 async function refreshBudget(){if(bundle)await inspectBudget();}
 let stateCache=null;
 function emit(){stateCache=null;for(const fn of [...listeners])try{fn();}catch{/* Status observers never own a transaction. */}}
 function report(result,scope){
  
  if(scope==='scope'&&['accepted','accepted-deferred','noop','saved','saved-local'].includes(result?.kind)){sharedAttention=null;attentionBundle=bundle;}
  if(Object.hasOwn(result??{},'attention')){sharedAttention=result.attention&&typeof result.attention==='object'?result.attention:null;attentionBundle=bundle;}
  else if(result?.sharedStatus==='conflict'){sharedAttention={kind:'conflict',reason:'shared-conflict-review-required',action:'conflict'};attentionBundle=bundle;}
  else if(['receive','publication'].includes(scope)&&(['accepted','accepted-deferred'].includes(result?.kind)||scope==='receive'&&result?.kind==='noop')){sharedAttention=null;attentionBundle=bundle;}
  else if(classifySyncReason(result?.reason)){sharedAttention=classifySyncReason(result.reason);attentionBundle=bundle;}
  outcome={kind:result?.kind,reason:result?.reason??null,scope};emit();return result;
 }
 function enqueue(fn){const task=tail.catch(()=>{}).then(()=>{if(closed)throw Error('unified-closed');return fn();});tail=task;task.then(emit,emit);return task;}
 function model(){const g=getGraph();if(!g?.isCurrent())throw Error('unified-graph-unavailable');return g.createModel();}
 const epoch=()=>getEpoch()+externalEpoch;
 const source=async()=>copy((await readSource())??{});
 function writable(){return registry?.state().selected?.transport==='attempts-v1';}
 function gate(write=true){if(closed||freezing)return {reason:'host-closing'};if(rotation?.state())return {reason:'rotation-review-required'};if(write&&!writable())return {reason:'read-only'};if(lifecycle?.state().status!=='ready')return {reason:lifecycle?.state().status||'disabled'};
  const g=getGraph();return g?.isCurrent()&&!g.hidden?true:{reason:g?.hidden?'view-hidden':'graph-unavailable'};}
 const store=createStore(layoutOf(await source()),value=>host.saveLayout(value));
 
 const stopLayoutIdle=store.onIdle(()=>{
  if(!closed&&!freezing&&publisherQueue?.state().lastResult?.reason==='layout-busy')void publisherQueue.resume();
  if(!closed&&!freezing&&structureWaiting&&gate()===true)void host.wakeStructure().catch(()=>{});
 });
 async function observe(){

  if(!bundle?.ready)return held('join-required');const captured=externalEpoch,current=await source();
  const result=await bundle.projection.observeExternal(current,{epoch:captured});
  if(result.kind==='review-required'){
   const preview=await bundle.projection.reviewExternal(result.id);
   if(preview.kind==='candidate'){if(bundle.scopeBridge&&bundle.scoped.state().accepted&&!equal(createScopeContract(preview.proposal.pipeline.config),bundle.scoped.state().accepted.contract))return {kind:'review-required',id:result.id};return bundle.projection.resolveExternal(result.id,{choice:'merge'});}
  }
  return result;
 }
 async function setupProjection(b){
  if(b.ready)return;
  if(!b.session.getLocalDocument())await b.projection.initialize({sourceData:rotationData??await source()});
  
  await b.projection.open();
  await b.coordinator.open();
  b.ready=true;await observe();
 }
 async function makeBundle({device,vault,access}){
  const backend=await openBackend({installation:device.state().installation,vault}),quota=createPrivateStoreBudget({store:backend,...(budgetLimits?{limits:budgetLimits}:{})});
  const privateStore=createDeviceBoundPrivateStore({store:quota.store,device,vault,access});
  // Native watcher callbacks can run before an adapter write promise settles.
  // Only that I/O window may account for its own event; later callbacks must
  // invalidate the epoch even when they reference a locally allocated path.
  const transportWrite=async(path,folder,action,{scoped=false}={})=>{
   const writing=publicationWrite;if(!writing||writing.bundle!==bundle)return action();
   const pendingId=scoped?b.scoped?.state().pending?.id:null,dir=b.scopedHistory?.directory;
   // The scoped writer validates/allocates a fresh immutable attempt before
   // calling this hook. Its pending receipt has no legacy attempts[] list.
   const scopedNew=!!(pendingId&&dir&&!folder&&path.startsWith(dir+'/')&&new RegExp('^'+pendingId+'\\.[a-f0-9]{64}\\.[a-f0-9]{32}\\.json$').test(path.slice(dir.length+1)));
   const io={path,folder,scopedNew};writing.io=io;
   try{return await action();}finally{if(writing.io===io)writing.io=null;}
  };
  const attempts=writable()?createAttemptHistory({stat:p=>adapter.stat(p),list:p=>adapter.list(p),readBinary:p=>adapter.readBinary(p),
   mkdir:p=>transportWrite(p,true,()=>adapter.mkdir(p)),writeBinary:(p,b)=>transportWrite(p,false,()=>adapter.writeBinary(p,b))},vault):null;
  const session=createDurableSyncSession({privateStore,...(attempts?{attemptHistory:attempts}:{sharedStore:createReadOnlyLayoutHistory(adapter,vault)}),vault,installation:device.state().installation,access,
   createModel:model,getEpoch:epoch,readLocalData:async()=>rotationData??source(),nextId:()=>rotation?.state()?.target===vault?rotation.state().rootId:randomSyncOperationId(),normalizeLocalLayout:raw=>normalizeJoinLayout(raw,model),projectLocalLayout:raw=>projectCurrentJoinLayout(raw,model),enableConflictResolution:!!attempts,checkpoint});
  const b={session,rawSession:session,projection:null,coordinator:null,backend,quota,attempts,ready:false,async open(){await quota.recover(async()=>{
   await session.open();
   if(scopeSupport&&attempts){
    const history=createScopedHistory({stat:p=>adapter.stat(p),list:p=>adapter.list(p),readBinary:p=>adapter.readBinary(p),mkdir:p=>adapter.mkdir(p),writeBinary:(p,x)=>adapter.writeBinary(p,x)},vault,{onWrite:(path,folder,fn)=>transportWrite(path,folder,fn,{scoped:true})});
    if(access==='sync'&&!session.state().initialized){const scan=await history.scan();if(scan.records.length&&!scan.blockers.length)await session.initialize({localBaseline:{schemaVersion:3,revision:0,groups:{},structures:{}},source:'explicit-empty'});}
    const runtime=await createScopedRuntime({session,privateStore,history,legacyHistory:attempts,vault,installation:device.state().installation,prepareScope:scopeSupport.prepareScope,getGraphEpoch:()=>scopeNotesEpoch+getEpoch(),getEpoch:()=>epoch()+store.snapshot().revision,checkpoint});
    b.scopeRuntime=runtime;b.scoped=runtime.scoped;b.scopedHistory=history;b.session=runtime.session;
    b.session.reviewRotationInput=async()=>{if(!b.scoped.state().accepted)return session.reviewRotationInput();const plan=await b.scoped.preview();return plan.kind==='candidate'?{records:plan.projectedRecords,inventory:plan.scan.inventory,fingerprint:plan.scan.fingerprint,issue:null}:{issue:plan.reason??plan.kind};};
   }
   b.projection=createPrivateConfigProjection({session:b.session,validateSettings,getExternalEpoch:()=>externalEpoch});
   b.coordinator=createSettingsCoordinator({session:b.session,documentStore:b.projection.documentStore,validateSettings,createModel:model,getGraphEpoch:epoch});
    if(b.scoped)b.scopeBridge=createScopeHostBridge({runtime:b.scopeRuntime,origin:scopeOrigin,store,coordinator:b.coordinator,readEffective:async()=>(await b.projection.documentStore.read()).data,prepareScope:scopeSupport.prepareScope,getGraphEpoch:()=>scopeNotesEpoch+getEpoch(),getEpoch:()=>epoch()+store.snapshot().revision,getExternalEpoch:()=>externalEpoch,getGraph,canWrite:()=>gate()===true,isEditing:()=>scopeEditing,getEditEpoch:()=>scopeEditVersion,
    runExclusive:fn=>lifecycle[lifecycle.state().status.startsWith('local-')?'runLocal':'run'](()=>fn()).then(unwrap),deliver,legacyHistory:attempts,
    beginWrite(){const directory=historyDirectory(b),parts=directory.split('/'),writing={bundle:b,attempts:new Set(),folders:new Set(parts.map((_,i)=>parts.slice(0,i+1).join('/')))};publicationWrite=writing;return ()=>{if(publicationWrite===writing)publicationWrite=null;};},
    onStatus:r=>{report(r,'scope');},getStructure:()=>({events:structureEvents,pathChanges:copy(pathChanges)}),clearStructure:()=>{structureEvents.length=0;pathChanges.length=0;pathBasis=null;structureWaiting=false;}
   });
   if(b.session.state().initialized&&rotation?.state()?.target!==vault)await setupProjection(b);
  });await inspectBudget();}};
  function historyDirectory(b){return b.scopedHistory.directory;}
  bundle=b;return b;
 }
 function startQueue(){
  if(!bundle?.ready||!bundle.attempts||publisherQueue||rotation?.state())return;
  const b=bundle,publisher=b.scopeBridge?b.scopeBridge.publisher:createLayoutDraftPublisher({session:b.session,coordinator:b.coordinator,attemptHistory:b.attempts,vault:registry.state().selected.vault,createModel:model,getEpoch:epoch,
   reserve(){const captured=epoch(),guard=store.reserveExternal(x=>x);if(!guard)return null;
    const directory=b.attempts.directory,parts=directory.split('/');
    const writing={bundle:b,attempts:new Set(b.session.state().pending?.attempts??[]),folders:new Set(parts.map((_,i)=>parts.slice(0,i+1).join('/')))};publicationWrite=writing;
    return {release(){if(publicationWrite===writing)publicationWrite=null;guard.release();},isCurrent:()=>gate()===true&&captured===epoch()};},
   runExclusive:fn=>lifecycle.run(()=>fn()).then(unwrap)});
  b.publisher=publisher;
  publisherQueue=createAutoPublishQueue({readLocal:()=>b.session.state(),publish:publisher.publish,canRun:gate,isAutoWork:s=>{
   // Only a journaled automatic *layout* intent is derived work the queue may
   // resume without the restored-work confirmation: the bridge archives it and
   // republishes the current structure. A scope intent stays on the review path
   // so an obsolete published branch is never silently replaced.
   const p=b.scopeBridge?b.scoped.state().pending:s.pending,record=p?.record??null;
   return !!record&&record.kind==='layout'&&record.intent==='structure'&&p.allowGraphTransition===true&&!p.desiredSettings&&!p.choice;
  },onResult:r=>{
   report(r,'publication');
   const q=publisherQueue,s=store.state();
   // The edit may end between the failed reservation and this async result.
   // Resume after the queue has recorded its held state, only for an idle store.
   if(r.reason==='layout-busy'&&!s.busy&&!s.locked&&!s.unsupported)Promise.resolve().then(()=>{
    if(q&&publisherQueue===q&&!closed&&!freezing)void q.resume();
   });
  }});
 }
 async function ensure(){
  if(scopeOriginFailure)throw scopeOriginFailure.cause;
  if(registry)return;
  registry=await openSyncConnections({app,pluginId,catalog:createSyncConnectionCatalog({adapter}),locks,checkpoint:step=>checkpoint('selection:'+step)});
  easyAuth=await createEasySyncAuthorization({app,pluginId,device:registry.device,checkpoint});
  if(scopeSupport)try{
   const verified=await openScopeOrigin({app,pluginId,device:registry.device,evidence:preScopeOrigin.state()});preScopeOrigin.bind(registry.device.state().installation);scopeOrigin=verified;
  }catch(cause){scopeOriginFailure={cause};error=String(cause?.message??cause);throw cause;}
  rotation=await openRotationControl({app,pluginId,device:registry.device});
  const device=await createLifecycleDevice({device:registry.device,app,pluginId,locks});
  lifecycle=createSyncLifecycle({device,openBundle:makeBundle,checkpoint:step=>checkpoint('lifecycle:'+step)});if(!registry.state().pending)await lifecycle.open();
  
  if(lifecycle.state().status==='disabled'&&registry.state().selected&&registry.device.state().connection&&!registry.device.state().connection.enabled)await lifecycle.openLocal();
  if(['paused','local-paused'].includes(lifecycle.state().status))await inspectBudget();
  startQueue();
 }
 async function run(fn){if(error)throw Error(error);const local=lifecycle?.state().status.startsWith('local-');const result=unwrap(await lifecycle[local?'runLocal':'run'](fn));if(result.kind==='held')throw Error(result.reason);return result;}
  async function deliver(){if(!bundle?.ready)return source();const data=(await bundle.projection.documentStore.read()).data;await onData(copy(data));return data;}
 async function stopQueue(){const q=publisherQueue;publisherQueue=null;await q?.close();}
 async function finishObservedStructure(){
  if(bundle?.scopeBridge)return {kind:'noop'};
  const s=bundle?.ready&&bundle.session.state(),p=s?.pending;
  if(!p||p.mode==='resolution'||!writable()||s.localState?.layoutDraft||s.localState?.pendingSave)return {kind:'noop'};
  const normalized={...p.operation,id:'0'.repeat(32)};
  if(p.id!==(await syncContentHash('KM-SYNC-STRUCTURE-ID-1\n'+JSON.stringify(copy(normalized)))).slice(0,32))return {kind:'noop'};
  structureWaiting=true;
  if(gate()!==true)return held(gate().reason);
  if(!probeSchema3Snapshot(p.proposal,model).ok)return held('graph-incompatible');
  const reserved=reserveReview();if(!reserved)return held('layout-busy');
  // Only an actual busy/hidden gate waits for idle. Releasing this own guard
  // must not turn a persistent missing-input hold into a self-waking scan loop.
  structureWaiting=false;
  try{
   const result=unwrap(await lifecycle.run(b=>b.session.finishPublished({id:p.id,canContinue:reserved.current})));
   if(result.kind.startsWith('accepted')){structureWaiting=false;if(reserved.current()){reserved.guard.apply(bundle.session.state().accepted.snapshot);await deliver();}}
   return report(result,'structure');
  }finally{reserved.guard.release();}
 }
 function assertSave(){if(scopeOriginFailure)throw scopeOriginFailure.cause;if(preScopeOrigin&&!scopeOrigin)preScopeOrigin.state();const status=lifecycle?.state().status;if(rotation?.state())throw Error('rotation-review-required');if(registry?.state().pending)throw Error('selection-review-required');const softBudget=budgetPaused();if(error||freezing||(!softBudget&&['recovery-required','closed','paused','local-paused','closing'].includes(status)))throw Error(error||status||'unified-closing');}
 function externalPending(sessionState){const s=sessionState??bundle?.session.state();if(!bundle?.ready||s.faulted||s.closed)return false;return typeof bundle.session.hasUnreviewedExternal==='function'?bundle.session.hasUnreviewedExternal():!!(()=>{const ext=bundle.session.getLocalDocument()?.data.external;return ext&&!ext.reviewed;})();}
 function publicationBasis(){const s=bundle.session.state();return {accepted:s.accepted?.fingerprint??null,pending:s.pending,draft:s.localState?.layoutDraft??null};}
 function reviewToken(kind,extra={}){const token=Object.freeze({});reviews.set(token,{kind,bundle,epoch:epoch(),basis:publicationBasis(),...extra});return token;}
 function consume(token,kind){const r=reviews.get(token);reviews.delete(token);return r?.kind===kind&&r.bundle===bundle&&r.epoch===epoch()&&equal(r.basis,publicationBasis())?r:null;}
 function recoveryGate(){
  if(lifecycle?.state().status!=='join-required')return gate();
  if(closed||freezing||!writable()||registry?.state().pending)return {reason:'shared-recovery-unavailable'};
  const g=getGraph();return g?.isCurrent()&&!g.hidden?true:{reason:g?.hidden?'view-hidden':'graph-unavailable'};
 }
 function reserveReview(joinRecovery=false){const captured=epoch(),guard=store.reserveExternal(value=>{if(!probeSchema3Snapshot(value,model).ok)throw Error('unified-graph-incompatible');return validateSchema3Snapshot(value);});return guard&&{guard,current:()=>(joinRecovery?recoveryGate():gate())===true&&epoch()===captured};}
 const hashValue=v=>syncContentHash(JSON.stringify(copy(v)));
 async function historicalBasis(){
  const scan=bundle?.attempts?await bundle.attempts.scan():null;
  if(scan&&(scan.issue||scan.blockers.length||scan.quarantined.length))throw Error('shared-input-blocked');
  return hashValue({source:await source(),view:store.snapshot(),epoch:epoch(),selected:registry?.state().selected??null,status:lifecycle?.state().status??'unselected',session:bundle?.session.state()??null,inventory:scan?.inventory??null});
 }
 function historicalGate(){
  assertSave();if(registry?.state().pending||rotation?.state())return false;
  const g=getGraph(),s=bundle?.session.state();
  return !!g?.isCurrent()&&!g.hidden&&(!s?.initialized||bundle.ready&&!s.pending&&!s.faulted&&!s.attemptConflict&&!s.localState?.layoutDraft&&!s.localState?.pendingSave&&!s.localState?.settingsDraft&&!externalPending());
 }
 async function writeLocalRecovery(destination,id,data){
  if(!/^[a-f0-9]{32}$/.test(id)||typeof destination?.create!=='function'||typeof destination?.read!=='function')throw Error('historical-backup-options');
  const body=JSON.stringify(copy(data)),hash=await syncContentHash(body),bytes=new TextEncoder().encode(body).length;
  await destination.create(id+'/initial-config.json',body);if(await destination.read(id+'/initial-config.json',bytes)!==body)throw Error('historical-backup-content');
  const manifest=JSON.stringify({version:1,id,scope:'unjoined-config-recovery',bytes,hash});await destination.create(id+'/manifest.json',manifest);
  if(await destination.read(id+'/manifest.json',262144)!==manifest||await syncContentHash(await destination.read(id+'/initial-config.json',bytes))!==hash)throw Error('historical-backup-content');
 }
 async function rotationBasis(){const s=bundle?.session.state();return hashValue({sequence:s?.sequence,accepted:s?.accepted?.fingerprint,local:s?.localState,pending:s?.pending,configuration:bundle?.session.getLocalDocument(),source:await source()});}
 async function rotationInput({destination,id,choice},intent=null){
  if(!getGraph()?.isCurrent()||getGraph().hidden||saveError)throw Error('rotation-graph-or-unsaved');
  if(!['accepted','draft'].includes(choice)||!destination?.location)throw Error('rotation-options');
  const backup=await verifyRecoveryExport({source:destination,id}),parts=backup.contents;
  if(backup.manifest.installation!==registry.device.state().installation)throw Error('rotation-backup-identity');
  const accepted=validateSchema3Snapshot(parts.get('accepted.json')),drafts=parts.get('drafts.json');
  const ops=backup.manifest.files.filter(r=>r.name.startsWith('operations/')).map(r=>parts.get(r.name));
  const projected=planSchema3Transactions(ops,{vault:backup.manifest.vault,baseline:{...accepted,groups:{},structures:{}},createModel:model});
  if(projected.status!=='candidate'||!equal(projected.proposal.groups,accepted.groups)||!equal(projected.proposal.structures,accepted.structures))throw Error('rotation-backup-projection');
  const selected=validateSchema3Snapshot(choice==='draft'?drafts?.layoutDraft?.value:accepted);
  if(!Object.keys(selected.groups).length||!probeSchema3Snapshot(selected,model).ok)throw Error('rotation-layout');
  if(parts.get('pending.json')||drafts?.pendingSave||drafts?.settingsDraft)throw Error('rotation-pending');
  let inventoryHash=null;
  if(!intent||registry.state().selected?.vault===intent.from){
   const s=bundle?.session.state();
   if(!s?.initialized||s.faulted||s.attemptConflict||s.pending||externalPending()||s.localState?.pendingSave||s.localState?.settingsDraft||registry.state().pending)throw Error('rotation-pending');
   if(backup.manifest.vault!==registry.state().selected.vault||!equal(s.accepted.snapshot,accepted)||!equal(s.localState,drafts)||!equal(bundle.session.getLocalDocument()?.data,parts.get('configuration.json')))throw Error('rotation-backup-stale');
   if(choice==='draft'&&drafts.layoutDraft.baseFingerprint!==s.accepted.fingerprint)throw Error('rotation-draft-stale');
   const scan=await bundle.session.reviewRotationInput();if(scan.issue)throw Error('rotation-shared-input:'+scan.issue);inventoryHash=scan.fingerprint;
   const plan=planSchema3Transactions(scan.records,{vault:backup.manifest.vault,baseline:{...accepted,groups:{},structures:{}},createModel:model});
   if(plan.status!=='candidate'||scan.records.length!==s.accepted.operations.length||!equal(plan.proposal.groups,accepted.groups)||!equal(plan.proposal.structures,accepted.structures))throw Error('rotation-shared-not-accepted');
  }
  const data={...parts.get('configuration.json')?.effective,layoutOverrides:selected};
  return {backup,selected,data,inventoryHash};
 }
 function rootOperation(vault,id,snapshot){return packSchema3Operation({vault,id,parents:[],changes:Object.entries(snapshot.groups).map(([group,record])=>({group,value:{schemaVersion:3,record,structures:record.note?{[record.note]:snapshot.structures[record.note]}:{}}}))});}
 async function openRotationTarget(){const device=await createLifecycleDevice({device:registry.device,app,pluginId,locks});lifecycle=createSyncLifecycle({device,openBundle:makeBundle,checkpoint:step=>checkpoint('lifecycle:'+step)});await lifecycle.open();if(lifecycle.state().status==='disabled')await lifecycle.openLocal();}
 async function performRotation(r){
  const {intent,destination}=r;
  const checked=await rotationInput({destination,id:intent.backupId,choice:intent.choice},rotation.state());
  if(checked.backup.hash!==intent.backupHash||await hashValue(checked.selected)!==intent.snapshotHash)throw Error('rotation-backup-changed');
  if(checked.inventoryHash&&checked.inventoryHash!==intent.inventoryHash)return held('rotation-shared-changed');
  const guard=store.reserveExternal(x=>validateSchema3Snapshot(x));if(!guard)return held('layout-busy');
  const captured=epoch();freezing=true;await stopQueue();
  try{
   if(registry.state().selected?.vault===intent.from&&await rotationBasis()!==intent.basisHash)throw Error('rotation-source-changed');
   await rotation.begin(intent);await checkpoint('rotation:after-intent');
   if(registry.state().selected?.vault!==intent.target||registry.state().pending){
    await lifecycle?.close();bundle=null;
    if(registry.device.state().connection?.enabled)await registry.device.disable();
    await checkpoint('rotation:after-disable');
    const p=await registry.preview(registry.state().pending?{action:'resume'}:{action:'new',vault:intent.target});
    if(p.kind!=='selection-preview')return p;
    const chosen=await registry.confirm(p.token);if(chosen.kind!=='selected')return chosen;
    await checkpoint('rotation:after-selection');
   }
   if(registry.state().selected?.vault!==intent.target)throw Error('rotation-target-changed');
   rotationData=checked.data;
   if(!bundle)await openRotationTarget();
   const pending=bundle.session.state().pending;
   if(pending&&(pending.id!==intent.rootId||await hashValue(pending.operation)!==intent.rootHash))throw Error('rotation-target-intent');
   const scan=await bundle.attempts.scan(pending?{intent:pending.operation,attempts:pending.attempts}:undefined);
   if(scan.issue||scan.blockers.some(row=>row.reason!=='own-truncated-attempt')||scan.quarantined.length||scan.records.some(op=>op.id!==intent.rootId)||scan.inventory.some(row=>!row.name.split('/').at(-1).startsWith(intent.rootId+'.'+intent.rootHash+'.')))throw Error('rotation-target-occupied');
   if(epoch()!==captured||!probeSchema3Snapshot(checked.selected,model).ok)throw Error('rotation-graph-changed');
   const result=unwrap(await bundle.quota.recover(async()=>{
    if(!bundle.session.state().initialized){const joined=await bundle.session.join({localData:rotationData,choice:'import'});if(!bundle.session.state().initialized)return joined;}
    await setupProjection(bundle);return {kind:'joined'};
   }));
   if(!bundle.ready)return result;
   const a=bundle.session.state().accepted;
   if(a.operations.length!==1||a.operations[0].id!==intent.rootId||await hashValue(a.operations[0])!==intent.rootHash||!equal(a.snapshot.groups,checked.selected.groups)||!equal(a.snapshot.structures,checked.selected.structures))throw Error('rotation-root-mismatch');
   await checkpoint('rotation:after-root');
   if(epoch()!==captured||!probeSchema3Snapshot(checked.selected,model).ok)return held('rotation-graph-changed');
   // Lifecycle cached join-required before direct recovery admission; reopen it
   // using the same authenticated target session before lifting the control gate.
   await lifecycle.close();bundle=null;await openRotationTarget();
   if(!bundle.ready)await bundle.quota.recover(()=>setupProjection(bundle));
   await rotation.complete();rotationData=null;exportTasks.clear();saveError=null;
   if(epoch()===captured)guard.apply(bundle.session.state().accepted.snapshot);await deliver();await inspectBudget();
   return report({kind:'rotated',from:intent.from,target:intent.target,rootId:intent.rootId},'rotation');
  }finally{freezing=false;guard.release();startQueue();}
 }
 const easySameLayout=(a,b)=>JSON.stringify(copy({groups:a.groups,structures:a.structures}))===JSON.stringify(copy({groups:b.groups,structures:b.structures}));
 function easyActiveReason(){
  const s=bundle?.session.state();if(!s)return 'clean';
  if(bundle?.scoped?.state().accepted){if(s.pending)return 'waiting';if(s.localState?.layoutDraft)return 'draft-pending';return bundle.scopeBridge.written()?'written':'clean';}
  if(s.pending)return 'waiting';
  if(s.localState?.layoutDraft)return 'draft-pending';
  const last=publisherQueue?.state().lastResult;
  if(last&&String(last.kind).startsWith('accepted'))return 'written';
  if(!s.accepted?.operations?.length)return 'awaiting-transfer';
  return 'clean';
 }
 // Internal (already-enqueued) forms of the public review methods. The easy
 // orchestration calls these inside a single host task; it never awaits a public
 // enqueued method from within a queued task (that would deadlock the serial queue).
 async function joinPreviewInternal(){
  if(rotation?.state())return held('rotation-review-required');
  if(!getGraph()?.isCurrent())return held('graph-unavailable');
  if(!bundle||bundle.ready)return held('join-not-required');const data=await source(),before=epoch();const result=unwrap(await lifecycle.join(b=>b.session.previewJoin({localData:data})));
  if(result.kind!=='join-preview')return result;
  const token=Object.freeze({});joinTokens.set(token,{data,epoch:before,fingerprint:result.fingerprint,currentFingerprint:result.currentFingerprint,canImport:result.canImport,canCurrent:result.canCurrent,bundle});return {...result,token,canImport:result.canImport&&writable(),canCurrent:result.canCurrent&&writable()};
 }
 async function joinConfirmInternal(token,choice){
  if(!getGraph()?.isCurrent())return held('graph-unavailable');
  const review=joinTokens.get(token);joinTokens.delete(token);if(!review||review.bundle!==bundle||review.epoch!==epoch()||!['import','shared','current'].includes(choice)||choice==='current'&&!review.canCurrent)return held('join-review-changed');
  const current=await source();if(!equal(layoutOf(current),layoutOf(review.data))||choice!=='shared'&&!writable())return held('join-source-changed');
  const guard=store.reserveExternal(value=>{if(!probeSchema3Snapshot(value,model).ok)throw Error('unified-graph-incompatible');return validateSchema3Snapshot(value);});if(!guard)return held('layout-busy');
  try{
   const result=unwrap(await lifecycle.join(async b=>{
    const joined=await b.session.join({localData:current,choice,expectedSharedFingerprint:review.fingerprint,...(choice!=='import'&&review.currentFingerprint?{expectedCurrentFingerprint:review.currentFingerprint}:{})});
    if(b.session.state().initialized)await setupProjection(b);return joined;
   }));
   if(!bundle.ready)return result;
   startQueue();
   if(epoch()!==review.epoch||!getGraph()?.isCurrent())return held('join-view-deferred');
   guard.apply(bundle.session.state().accepted.snapshot);await deliver();return {kind:'joined',result};
  }finally{guard.release();}
 }
 async function selectInternal(token){
  if(rotation?.state())return held('rotation-review-required');
  if(bundle&&registry.device.state().connection?.enabled&&!registry.state().pending)return held('disable-before-selection');await ensure();await stopQueue();await lifecycle.close();bundle=null;
  const result=await registry.confirm(token);
  const device=await createLifecycleDevice({device:registry.device,app,pluginId,locks});lifecycle=createSyncLifecycle({device,openBundle:makeBundle,checkpoint:step=>checkpoint('lifecycle:'+step)});if(!registry.state().pending)await lifecycle.open();
  if(lifecycle.state().status==='disabled'&&registry.device.state().connection&&!registry.device.state().connection.enabled)await lifecycle.openLocal();
  startQueue();return result;
 }
 async function enableInternal(vault){await stopQueue();await lifecycle.enable(vault);startQueue();return {kind:'enabled'};}
 async function easyJoin(){
  if(scopeSupport&&bundle?.scopeBridge){
   const incoming=await bundle.scopedHistory.scan(),legacy=await bundle.attempts.scan();
   if(incoming.records.length||bundle.rawSession.getScopedState()||legacy.records.length===0){
    if(!bundle.session.state().initialized)await lifecycle.join(async b=>{await b.rawSession.initialize({localBaseline:{schemaVersion:3,revision:0,groups:{},structures:{}},source:'explicit-empty'});await setupProjection(b);return {kind:'joined'};});
    else if(!bundle.ready)await setupProjection(bundle);
    startQueue();const result=await bundle.scopeBridge.resume();easy.phase='active';easy.reason=null;easy.target=null;return {kind:'easy-joined',result};
   }
  }
  if(!getGraph()?.isCurrent()){easy.phase='preparing';easy.reason='graph-unavailable';return held('graph-unavailable');}
  const preview=await joinPreviewInternal();
  if(preview.kind!=='join-preview'){easy.phase='paused';easy.reason=preview.reason??preview.kind;return preview;}
  const local=preview.local,localEmpty=!local||Object.keys(local.groups||{}).length===0;
  let choice=null;
  if(preview.localIssue){easy.phase='review-required';easy.reason='local-layout-review';easy.target=preview;return {kind:'easy-review-required',reason:'local-layout-review',preview};}
  if(localEmpty)choice='shared';
  else if(preview.canImport&&preview.operations===0)choice='import';
  else if(preview.canImport&&preview.operations>0&&preview.shared&&easySameLayout(local,preview.shared))choice='shared';
  else {easy.phase='review-required';easy.reason='join-choice-required';easy.target=preview;return {kind:'easy-review-required',reason:'join-choice-required',preview};}
  easy.phase='joining';easy.reason=null;
  const result=await joinConfirmInternal(preview.token,choice);
  if(['joined','adopted','adopted-deferred','imported','imported-deferred','already-joined'].includes(result.kind)){easy.phase='active';if(bundle?.scopeBridge)await bundle.scopeBridge.resume();easy.reason=easyActiveReason();easy.target=null;return {kind:'easy-joined',result};}
  easy.phase=result.kind==='review-required'?'review-required':'paused';easy.reason=result.reason??result.kind;easy.target=preview;return result;
 }
 async function easySelect(candidate){
  easy.phase='preparing';easy.reason=null;easy.target={vault:candidate.vault,transport:candidate.transport};
  const p=await registry.preview({action:'join',vault:candidate.vault,transport:candidate.transport});
  if(p.kind!=='selection-preview'){easy.phase='paused';easy.reason=p.reason;return p;}
  const result=await selectInternal(p.token);
  if(result.kind!=='selected'){easy.phase='paused';easy.reason=result.reason;return result;}
  const st=lifecycle.state().status;
  if(st==='join-required')return await easyJoin();
  if(st==='ready'||st==='paused'){easy.phase='active';if(bundle?.scopeBridge)await bundle.scopeBridge.resume();easy.reason=easyActiveReason();return {kind:'easy-active'};}
  easy.phase='preparing';easy.reason=st;return {kind:'easy-preparing'};
 }
 async function easyResume({reenable=false}={}){
  const auth=easyAuth.state();
  if(!auth.authorized){easy.phase='idle';easy.reason=null;return held('easy-sync-not-authorized');}
  if(!auth.enabled&&!reenable){easy.phase='off';easy.reason=null;return {kind:'easy-off'};}
  if(error){easy.phase='paused';easy.reason=error;return held(error);}
  if(rotation?.state()){easy.phase='paused';easy.reason='rotation-review-required';return held('rotation-review-required');}
  if(registry.state().pending){const r=await registry.resume();if(r.kind!=='selected'&&r.kind!=='ready'){easy.phase='paused';easy.reason=r.reason;return r;}}
  const selected=registry.state().selected;
  if(selected){
   const conn=registry.device.state().connection;
   if(!conn?.enabled){
    if(reenable)await enableInternal(selected.vault);
    else {easy.phase='off';easy.reason=null;return {kind:'easy-off'};}
   }
   const st=lifecycle.state().status;
   if(st==='join-required')return await easyJoin();
   if(st==='ready'||st==='paused'){easy.phase='active';if(bundle?.scopeBridge)await bundle.scopeBridge.resume();easy.reason=easyActiveReason();return {kind:'easy-active'};}
   if(st==='recovery-required'){easy.phase='paused';easy.reason=lifecycle.state().recoveryReason??'recovery-required';return held(easy.reason);}
   easy.phase='preparing';easy.reason=st;return {kind:'easy-preparing'};
  }
  const scan=await createSyncConnectionCatalog({adapter}).scan();
  if(scan.kind!=='catalog'){easy.phase='paused';easy.reason=scan.reason;return scan;}
  const writableCandidates=scan.candidates.filter(c=>c.transport==='attempts-v1');
  const readonlyCandidates=scan.candidates.filter(c=>c.transport==='v2');
  if(writableCandidates.length===1)return await easySelect(writableCandidates[0]);
  if(writableCandidates.length>1){easy.phase='selecting';easy.reason=null;easy.candidates=copy(scan.candidates);return {kind:'easy-selecting',candidates:copy(scan.candidates)};}
  if(readonlyCandidates.length>0){easy.phase='review-required';easy.reason='legacy-read-only';easy.candidates=copy(readonlyCandidates);return {kind:'easy-legacy-read-only',candidates:copy(readonlyCandidates)};}
  const boot=createDefaultLayoutBootstrap(adapter);
  const ensured=await boot.ensure();
  if(ensured.kind==='held'){easy.phase='paused';easy.reason=ensured.reason;return ensured;}
  const rescan=await createSyncConnectionCatalog({adapter}).scan();
  if(rescan.kind!=='catalog'){easy.phase='paused';easy.reason=rescan.reason;return rescan;}
  const def=rescan.candidates.find(c=>c.vault===DEFAULT_LAYOUT_VAULT_ID&&c.transport==='attempts-v1');
  if(def)return await easySelect(def);
  easy.phase='awaiting-transfer';easy.reason=null;return {kind:'easy-awaiting-transfer'};
 }
 function noticeProblem(){const state=host.state(),a=state.attention;if(!a||!state.selected)return null;return {vault:state.selected.vault,kind:a.kind,revision:bundle?.scopeBridge?.revision()??state.session?.accepted?.fingerprint??a.reason??'unknown'};}
 const host={store,
  supportsScopeSync:!!scopeSupport,
  scopeEpoch:()=>epoch(),
  scopeFilesEpoch:()=>scopeNotesEpoch+getEpoch(),
  shouldAutoOpenNotice(){const problem=noticeProblem();return !problem||!noticeDedup?true:noticeDedup.shouldAutoOpen(problem);},
  dismissNotice(){const problem=noticeProblem();if(problem&&noticeDedup)noticeDedup.dismiss(problem);},
  scopeState:()=>bundle?.scoped?.state()??null,
  scopeIntent:()=>{
   const intent=bundle?.scoped?.state().scopeIntent;
   return intent?{id:intent.id,config:applySharedScope({},intent.contract)}:null;
  },
  discardScopeIntent:id=>enqueue(async()=>{
   assertSave();
   if(!bundle?.ready||!bundle.scopeBridge||budgetPaused())return held('scope-intent-unavailable');
   return bundle.scopeBridge.discardIntent(id);
  }),
  setScopeEditing(value){scopeEditing=!!value;scopeEditVersion++;},
  notifyGraphChange(change){if(!scopeSupport||!change?.path||change.path==='Utilities/API Key.md')return;externalEpoch++;scopeNotesEpoch++;stateCache=null;if(bundle?.scoped?.state().accepted&&structureEvents.length<64)structureEvents.push(copy(change));},
  previewScope:()=>enqueue(async()=>{
   if(!bundle?.scopeBridge||!bundle.ready)return held('scope-join-required');
   const plan=await bundle.scoped.preview(),pending=bundle.scoped.state().pending;
   let review;
   if(pending&&pending.record.kind==='scope'&&!['scope-review','layout-review'].includes(plan.kind))review={kind:'review',pending:true,options:[{id:pending.id,contract:pending.record.contract,snapshot:pending.record.checkpoint,graphBasis:pending.record.graphBasis}]};
   else review=await bundle.scopeBridge.review();
   if(review.kind!=='review')return review;
   const token=Object.freeze({});scopeReviews.set(token,{bundle,sessionToken:review.token??null,pendingId:review.pending?pending.id:null,epoch:epoch(),basis:await hashValue([bundle.coordinator.state(),store.snapshot(),scopeEditVersion])});return {...review,token};
  }),
  previewScopeRestore:({source:backupSource,id}={})=>enqueue(async()=>{
   if(!bundle?.scopeBridge||!historicalGate())return held('scope-restore-unavailable');
   const verified=backupSource?await verifyRecoveryExport({source:backupSource,id}):null;
   if(verified&&verified.manifest.version!==2)return held('scope-recovery-version');
   const archive=verified?{version:1,state:verified.contents.get('scope-state.json'),records:[...verified.contents].filter(([name])=>name.startsWith('scoped-operations/')).map(([,value])=>value)}:await bundle.scoped.exportArchive();
   const vault=verified?.manifest.vault??registry.state().selected.vault,basis=await historicalBasis();
   const options=await prepareScopedRecovery({archive,vault,prepareScope:scopeSupport.prepareScope});
   if(basis!==await historicalBasis())return held('scope-review-changed');
   const token=Object.freeze({});scopeRestoreReviews.set(token,{bundle,basis,backupSource,id,backupHash:verified?.hash,options});
   return {kind:'review',restore:true,token,options};
  }),
  confirmScopeRestore:(token,choice)=>enqueue(async()=>{
   const review=scopeRestoreReviews.get(token);scopeRestoreReviews.delete(token);
   if(!review||review.bundle!==bundle||!historicalGate()||review.basis!==await historicalBasis())return held('scope-review-changed');
   if(review.backupSource&&(await verifyRecoveryExport({source:review.backupSource,id:review.id})).hash!==review.backupHash)return held('scope-review-changed');
   const selected=review.options.find(o=>o.id===choice);if(!selected||selected.blocked)return held('scope-choice-required');
   return bundle.scopeBridge.restoreLocal(selected);
  }),
  discardScopeRestore:token=>scopeRestoreReviews.delete(token),
  discardScope:token=>scopeReviews.delete(token),
  confirmScope:(token,choice)=>enqueue(async()=>{
   const review=scopeReviews.get(token);scopeReviews.delete(token);if(!review||review.bundle!==bundle||review.epoch!==epoch()||review.basis!==await hashValue([bundle.coordinator.state(),store.snapshot(),scopeEditVersion]))return held('scope-review-changed');
   return review.pendingId?bundle.scoped.state().pending?.id===review.pendingId?bundle.scopeBridge.retryPending():held('scope-pending-changed'):bundle.scopeBridge.confirm(review.sessionToken,choice);
  }),
  state:()=>{if(stateCache)return stateCache;const sessionState=bundle?.session.state()??null;const state={status:error?'recovery-required':rotation?.state()?'rotation-review-required':registry?.state().pending?'selection-review-required':lifecycle?.state().status??'unselected',rotationPending:rotation?.state()??null,error,recoveryReason:lifecycle?.state().recoveryReason??null,saveError,outcome,privateBudget,externalPending:externalPending(sessionState),selectionPending:registry?.state().pending?.selection??null,selected:registry?.state().selected??null,installation:registry?.device.state().installation??null,session:sessionState,externalEpoch,publication:publisherQueue?.state()??null};const normal=attention(state),scoped=bundle?.scopeBridge?.attention();return stateCache={...state,scopeEditing,scopeState:bundle?.scoped?.state()??null,attention:normal&&['recovery','unsaved','damaged','rotation','selection'].includes(normal.kind)?normal:scoped??normal};},
  subscribe(fn){if(typeof fn!=='function'||listeners.size>=32)throw Error('unified-status-listener');listeners.add(fn);return ()=>listeners.delete(fn);},
  discover:()=>enqueue(async()=>{const catalog=createSyncConnectionCatalog({adapter}),scan=await catalog.scan();if(scan.kind==='catalog'||!['catalog-file-budget','catalog-byte-budget'].includes(scan.reason))return scan;
   const topology=await catalog.scan({target:{vault:'0'.repeat(32),transport:'attempts-v1'}});if(topology.kind!=='catalog')return topology;
   return {kind:'catalog',scope:'namespaces-only',reason:scan.reason,namespaces:topology.namespaces,candidates:topology.namespaces.map(n=>({...n,operations:null,verified:false}))};}),
  diagnostics:()=>enqueue(async()=>{
   await publisherQueue?.settled();await lifecycle?.settled();await inspectBudget();const state=host.state(),s=state.session;
   let sharedInventory=null;if(bundle?.attempts)try{const scan=await bundle.attempts.scan();sharedInventory={inventory:scan.inventory,blockers:scan.blockers,quarantined:scan.quarantined};}catch{sharedInventory={issue:'attempt-scan-unavailable'};}
   // Read-only, bounded evidence: never export sealed localStorage or device-bound identity.
   const origin=state.scopeState?scopeOrigin?.state():null,preOrigin=state.scopeState?preScopeOrigin?.state():null;
   const provenance=p=>p?{version:1,scopeEdited:p.scopeEdited===true,layoutEdited:p.layoutEdited===true,restored:p.restored===true,uncertain:p.uncertain===true}:null;
   const joinEvidence={freshAtLoad:scopeSupport?.fresh===true,preOrigin:preOrigin?{fresh:preOrigin.fresh===true,bound:!!preOrigin.boundInstallation,provenance:provenance(preOrigin.provenance)}:null,origin:origin?{fresh:origin.fresh===true,healthy:origin.healthy===true,provenance:provenance(origin.provenance)}:null};
   return copy({version:1,status:state.status,error:state.error,recoveryReason:state.recoveryReason,saveError:state.saveError,connection:state.selected,selectionPending:state.selectionPending,rotationPending:state.rotationPending,installation:state.installation,
    attemptConflict:s?.attemptConflict??null,sharedInventory,privateBudget,
    scope:state.scopeState?{joinEvidence,accepted:state.scopeState.accepted?{fingerprint:state.scopeState.accepted.fingerprint,heads:state.scopeState.accepted.heads,records:state.scopeState.accepted.recordRefs?.length??0}:null,pending:state.scopeState.pending?{id:state.scopeState.pending.id,kind:state.scopeState.pending.record?.kind??null}:null,localDraft:!!state.scopeState.localScopeDraft}:null,
    sequence:s?.sequence??null,faulted:s?.faulted??false,accepted:s?.accepted??null,pending:s?.pending??null,layoutDraft:s?.localState?.layoutDraft??null,
    pendingSave:s?.localState?.pendingSave??null,externalPending:state.externalPending,outcome:state.outcome,
    publication:state.publication?{closed:!!state.publication.closed,armed:!!state.publication.armed,paused:!!state.publication.paused,running:!!state.publication.running,lastResult:state.publication.lastResult?{kind:state.publication.lastResult.kind,reason:state.publication.lastResult.reason??null}:null}:null,view:store.state()});
  }),
  exportRecovery:options=>enqueue(async()=>{
   if(!bundle?.ready||error||bundle.session.state().faulted)return held('reopen-required');
   if(!/^[a-f0-9]{32}$/.test(options?.id)||!options.destination)throw Error('recovery-export-options');
   freezing=true;await stopQueue();
   try{
    let data=exportTasks.get(options.id);
    if(!data){data=await lifecycle.exportRecovery({capture:async value=>{if(bundle?.scoped)value.session.scopedArchive={...await bundle.scoped.exportArchive(),legacyOperations:bundle.rawSession.state().accepted?.operations??[]};return value;}});exportTasks.clear();exportTasks.set(options.id,data);}
    const result=await withExportFolders(options.destination,options.id,()=>exportRecoveryParts({...options,...data}));await verifyRecoveryExport({source:options.destination,id:options.id});await inspectBudget();return result;
   }finally{freezing=false;startQueue();}
  }),
  // Compare the last prepared graph with this device's accepted outline.
  // Keep paths local to the settings view, out of notices and status reports.
  missingLayoutGroups(){
   const state=host.state(),a=state.scopeState?.accepted;
   if(!a||state.attention?.reason!=='missing-group')return [];
   const graph=bundle?.scoped?.prepared(a.contract);
   if(!graph)return [];
   // Only build the isolated model once per prepared graph, on demand.
   if(!preparedGroupKeys.has(graph))preparedGroupKeys.set(graph,new Set(graph.createModel().keys()));
   const keys=preparedGroupKeys.get(graph);
   return Object.keys(a.snapshot.groups).filter(key=>key!=='root'&&!keys.has(key)).map(key=>{
    const [,path,heading]=JSON.parse(key);
    return path+heading;
   });
  },
  changedOutlinePaths(){
   const a=host.state().scopeState?.accepted;
   const basis=a&&bundle?.scoped?.prepared(a.contract)?.graphBasis;
   if(!basis)return [];
   const previous=new Map(a.graphBasis.files.map(f=>[f.path,f.structureHash]));
   return basis.files.filter(f=>previous.has(f.path)&&previous.get(f.path)!==f.structureHash).map(f=>f.path);
  },
  previewRename:()=>enqueue(()=>bundle?.scopeBridge?.reviewRename()??held('scope-publication-unavailable')),
  confirmRename:(token,path)=>enqueue(()=>bundle?.scopeBridge?.reviewRename({token,path})??held('scope-publication-unavailable')),
  // Explicit maintenance: keep current state, drop superseded private journal
  // copies. Runs inside a cleanup admission so a soft-limit pause cannot block
  // the very operation that relieves it. Nothing is deleted without the caller
  // having exported a recovery backup first.
  compactPrivateCache:()=>enqueue(async()=>{
   if(!bundle?.ready||error||bundle.session.state().faulted)return held('reopen-required');
   // A pending publication is preserved inside the checkpoint, so compaction can
   // still run when the soft-limit pause is what keeps that publication stuck.
   // A completed import join keeps its record around, so only an unfinished one
   // must block maintenance.
   const joining=bundle.rawSession.state().joining;
   if(joining&&!joining.completed)return held('publication-pending');
   const before=await inspectBudget();
   const result=await bundle.quota.cleanup(()=>bundle.session.compact());
   const value=unwrap(result);
   if(!value||typeof value!=='object'||typeof value.eventsRemoved!=='number')return value;
   await lifecycle.refreshAfterCleanup();
   const after=await inspectBudget();
   if(after?.complete&&!after.paused&&attentionBundle===bundle&&sharedAttention?.kind==='capacity')sharedAttention=null;
   emit();
   return {kind:'compacted',...value,before:{bytes:before?.bytes??null,files:before?.files??null,events:before?.events??null},after:{bytes:after?.bytes??null,files:after?.files??null,events:after?.events??null}};
  }),
  previewRollback:options=>enqueue(async()=>{
   if(!lifecycle?.state().status.startsWith('local-'))return held('disable-before-rollback');
   if(rotation?.state()||registry?.state().pending)return held('selection-or-rotation-review-required');
   const checked=await rotationInput(options),exportId=randomSyncOperationId();
   const token=Object.freeze({});reviews.set(token,{kind:'rollback',epoch:epoch(),options:{...options},exportId,basisHash:await rotationBasis(),backupHash:checked.backup.hash,inventoryHash:checked.inventoryHash});
   return {kind:'rollback-review',token,exportId,data:copy(checked.data),choice:options.choice,backup:options.destination.location+'/'+options.id,path:options.destination.location+'/'+exportId+'/data.json'};
  }),
  confirmRollback:token=>enqueue(async()=>{
   const r=reviews.get(token);reviews.delete(token);
   if(r?.kind!=='rollback'||!lifecycle?.state().status.startsWith('local-')||rotation?.state()||registry?.state().pending||r.epoch!==epoch()||r.basisHash!==await rotationBasis())return held('rollback-review-changed');
   const checked=await rotationInput(r.options);
   if(checked.backup.hash!==r.backupHash||checked.inventoryHash!==r.inventoryHash)return held('rollback-review-changed');
   const guard=store.reserveExternal(value=>validateSchema3Snapshot(value));if(!guard)return held('layout-busy');
   freezing=true;await stopQueue();
   try{return await withExportFolders(r.options.destination,r.exportId,async()=>{
    const {destination}=r.options,body=JSON.stringify(cloneBoundedSyncJson(checked.data,{maxBytes:8388608}));
    const manifest={version:1,id:r.exportId,scope:'compatibility-data-not-acceptance',bytes:new TextEncoder().encode(body).length,hash:await syncContentHash(body)};
    await destination.create(r.exportId+'/data.json',body);
    if(await destination.read(r.exportId+'/data.json',manifest.bytes)!==body)throw Error('rollback-output-conflict');
    const current=await rotationInput(r.options);
    if(r.epoch!==epoch()||r.basisHash!==await rotationBasis()||current.backup.hash!==r.backupHash||current.inventoryHash!==r.inventoryHash)return held('rollback-review-changed');
    await destination.create(r.exportId+'/manifest.json',JSON.stringify(copy(manifest)));
    const verified=await readCompatibilityExport({source:destination,id:r.exportId});if(!equal(verified,checked.data))throw Error('rollback-output-conflict');
    const final=await rotationInput(r.options);
    if(r.epoch!==epoch()||r.basisHash!==await rotationBasis()||final.backup.hash!==r.backupHash||final.inventoryHash!==r.inventoryHash)return held('rollback-review-changed');
    return {kind:'compatibility-exported',id:r.exportId,path:destination.location+'/'+r.exportId+'/data.json',choice:r.options.choice,backup:destination.location+'/'+r.options.id};
   });
   }finally{guard.release();freezing=false;startQueue();}
  }),
  previewRotation:options=>enqueue(async()=>{
   if(rotation?.state())return held('rotation-review-required');await publisherQueue?.settled();await lifecycle?.settled();
   const checked=await rotationInput(options),target=randomSyncOperationId(),rootId=randomSyncOperationId();
   const capacity=await registry.preview({action:'new',vault:target});if(capacity.kind==='selection-preview')registry.discard(capacity.token);else if(capacity.reason!=='disable-before-switch')return capacity;
   const intent={version:1,installation:registry.device.state().installation,from:registry.state().selected.vault,target,rootId,backupId:options.id,location:options.destination.location,backupHash:checked.backup.hash,snapshotHash:await hashValue(checked.selected),rootHash:await hashValue(rootOperation(target,rootId,checked.selected)),basisHash:await rotationBasis(),inventoryHash:checked.inventoryHash,choice:options.choice};
   const token=Object.freeze({});reviews.set(token,{kind:'rotation',epoch:epoch(),intent,destination:options.destination});
   return {kind:'rotation-review',token,from:intent.from,target,rootId,choice:options.choice,proposal:checked.selected,backup:intent.location+'/'+intent.backupId};
  }),
  previewAbandonPublication:({destination,id}={})=>enqueue(async()=>{
   if(rotation?.state()||!bundle?.ready||lifecycle.state().status.startsWith('local-'))return held('enable-before-publication-review');
   await publisherQueue?.settled();const backup=await verifyRecoveryExport({source:destination,id}),s=bundle.session.state();
   if(!s.pending||!equal(backup.contents.get('pending-operation.json'),s.pending.operation)||!equal(backup.contents.get('drafts.json'),s.localState)||backup.manifest.vault!==registry.state().selected.vault||backup.manifest.installation!==registry.device.state().installation)throw Error('abandon-backup-stale');
   if(bundle.scoped?.state().pending){
    if(!equal(backup.contents.get('scope-state.json')?.pending,bundle.scoped.state().pending))return held('abandon-backup-stale');
    const scan=await bundle.scopeRuntime.history.scan({intent:bundle.scoped.state().pending.record});
    return {kind:'abandon-review',token:reviewToken('abandon-scoped',{destination,id,backupHash:backup.hash,inventoryHash:scan.fingerprint,pendingId:bundle.scoped.state().pending.id}),pendingId:s.pending.id};
   }
   const scan=await bundle.session.reviewAbandonPublication();if(scan.issue)return held(scan.issue);
   return {kind:'abandon-review',token:reviewToken('abandon',{destination,id,backupHash:backup.hash,inventoryHash:scan.fingerprint,head:s.head}),pendingId:s.pending.id};
  }),
  confirmAbandonPublication:token=>enqueue(async()=>{
   const scopedReview=reviews.get(token);
   if(scopedReview?.kind==='abandon-scoped'){
    const r=consume(token,'abandon-scoped');if(!r||rotation?.state()||bundle.scoped?.state().pending?.id!==r.pendingId)return held('abandon-review-changed');
    const backup=await verifyRecoveryExport({source:r.destination,id:r.id});if(backup.hash!==r.backupHash||!equal(backup.contents.get('scope-state.json')?.pending,bundle.scoped.state().pending))return held('abandon-backup-changed');
    return report(unwrap(await bundle.quota.recover(()=>bundle.scoped.abandonPending({fingerprint:r.inventoryHash}))),'recovery');
   }
   const r=consume(token,'abandon');if(!r||bundle.session.state().head!==r.head||rotation?.state())return held('abandon-review-changed');
   freezing=true;await stopQueue();try{const backup=await verifyRecoveryExport({source:r.destination,id:r.id});if(backup.hash!==r.backupHash)throw Error('abandon-backup-changed');return report(unwrap(await bundle.quota.recover(()=>bundle.session.abandonPublication(r))),'recovery');}finally{freezing=false;startQueue();}
  }),
  previewRotationResume:({destination}={})=>enqueue(async()=>{
   const intent=rotation?.state();if(!intent)return held('rotation-not-pending');if(destination?.location!==intent.location)throw Error('rotation-backup-location');
   const checked=await rotationInput({destination,id:intent.backupId,choice:intent.choice},intent);
   if(checked.backup.hash!==intent.backupHash)throw Error('rotation-backup-changed');
   const token=Object.freeze({});reviews.set(token,{kind:'rotation',epoch:epoch(),intent,destination});return {kind:'rotation-review',token,from:intent.from,target:intent.target,rootId:intent.rootId,choice:intent.choice,proposal:checked.selected,backup:intent.location+'/'+intent.backupId};
  }),
  confirmRotation:token=>enqueue(async()=>{const r=reviews.get(token);reviews.delete(token);if(r?.kind!=='rotation'||r.epoch!==epoch())return held('rotation-review-changed');return performRotation(r);}),
  previewRotationAbort:()=>enqueue(async()=>{
   const intent=rotation?.state();if(!intent||registry.state().pending||registry.state().selected?.vault!==intent.from)return held('rotation-already-switched');
   const token=Object.freeze({});reviews.set(token,{kind:'rotation-abort',intent,epoch:epoch()});return {kind:'rotation-abort-review',token,from:intent.from,target:intent.target};
  }),
  confirmRotationAbort:token=>enqueue(async()=>{
   const r=reviews.get(token);reviews.delete(token);if(r?.kind!=='rotation-abort'||r.epoch!==epoch()||!equal(r.intent,rotation?.state())||registry.state().pending||registry.state().selected?.vault!==r.intent.from)return held('rotation-abort-changed');
   if(!bundle)await openRotationTarget();await rotation.complete();rotationData=null;startQueue();return report({kind:'rotation-aborted',from:r.intent.from},'rotation');
  }),
  previewSelection:options=>enqueue(async()=>{await ensure();return rotation.state()?held('rotation-review-required'):registry.preview(options);}),
  discardSelection:token=>registry?.discard(token),
  confirmSelection:token=>enqueue(()=>selectInternal(token)),
  previewJoin:()=>enqueue(joinPreviewInternal),
  discardJoin:token=>joinTokens.delete(token),
  discardReview(token){const r=reviews.get(token);if(r?.sessionToken){if(r.kind==='shared-recovery')r.bundle.session.discardSharedRecovery(r.sessionToken);else r.bundle.session.discardConflictReview(r.sessionToken);}reviews.delete(token);},
  previewSharedRecovery:()=>enqueue(async()=>{
   if(!bundle||recoveryGate()!==true)return held(recoveryGate().reason||'join-required');
   const review=unwrap(await lifecycle[lifecycle.state().status==='join-required'?'join':'run'](b=>b.session.previewSharedRecovery()));if(review.kind!=='shared-recovery-review')return report(review,'recovery');
   return {...review,token:reviewToken('shared-recovery',{sessionToken:review.token})};
  }),
  confirmSharedRecovery:token=>enqueue(async()=>{
   const review=consume(token,'shared-recovery');if(!review||recoveryGate()!==true)return held('shared-recovery-changed');
   const reserved=reserveReview(true);if(!reserved)return held('layout-busy');
   try{return report(unwrap(await lifecycle[lifecycle.state().status==='join-required'?'join':'run'](b=>b.session.confirmSharedRecovery(review.sessionToken,{canContinue:reserved.current}))),'recovery');}finally{reserved.guard.release();}
  }),
  previewPublication:()=>enqueue(async()=>{
   if(bundle?.scopeBridge&&bundle.ready){const state=bundle.session.state();if(!state.pending&&!state.localState?.layoutDraft)return held('no-pending-publication');
    // A pure structure intent may be journaled while its record never reached
    // the shared log. The review names that fact so the UI can explain that
    // confirming archives the stale intent instead of republishing it.
    const scopedPending=bundle.scoped.state().pending;
    const preview={};
    if(bundle.scoped.state().scopeIntent){
     const blocked=await bundle.scopeBridge.reviewBlocker(preview);
     if(blocked)return blocked;
    }
    let pendingUnpublished=false;
    if(scopedPending?.record?.kind==='scope'&&scopedPending.record.intent==='structure'&&scopedPending.allowGraphTransition===true&&!scopedPending.desiredSettings&&!scopedPending.choice){
     try{pendingUnpublished=(await bundle.scopeRuntime.history.scan({intent:scopedPending.record})).records.every(r=>r.id!==scopedPending.id);}
     catch{pendingUnpublished=false;}
    }
    return {kind:'publication-review',token:reviewToken('scoped-publication',{repair:preview.repair??null,scopedBasis:await hashValue([state.pending,state.localState,bundle.scoped.state().scopeIntent?.id??null])}),competition:false,shared:null,retryRepair:!!scopedPending?.repairedFrom,repair:preview.repair?copy({target:preview.repair.target,affected:preview.repair.affected}):null,pendingUnpublished,accepted:state.accepted.snapshot,pending:state.pending,draft:state.localState?.layoutDraft};}
   if(!bundle?.ready||!publisherQueue)return held('publication-unavailable');await publisherQueue.settled();const captured=epoch(),basis=publicationBasis();
   if(basis.pending?.mode==='resolution')return held('conflict-confirmation-required');
   if(!basis.pending&&!basis.draft)return held('no-pending-publication');
   const scan=await bundle.session.reviewPublicationInput();if(scan.issue)return held(scan.issue);
   if(captured!==epoch()||!equal(basis,publicationBasis()))return held('publication-review-changed');
   const accepted=bundle.session.state().accepted,competition=scan.records.some(op=>!accepted.appliedIds.includes(op.id)&&op.id!==basis.pending?.id);
   const shared=planSchema3Transactions(scan.records,{vault:registry.state().selected.vault,baseline:{...accepted.snapshot,groups:{},structures:{}},createModel:model});
   return {kind:'publication-review',token:reviewToken('publication',{inventory:copy(scan.inventory)}),competition,shared:shared.status==='candidate'?shared.proposal:null,accepted:accepted.snapshot,pending:basis.pending,draft:basis.draft};
  }),
  confirmPublication:token=>enqueue(async()=>{
   if(bundle?.scopeBridge){const review=consume(token,'scoped-publication');if(!review||review.scopedBasis!==await hashValue([bundle.session.state().pending,bundle.session.state().localState,bundle.scoped.state().scopeIntent?.id??null]))return held('publication-review-changed');return publisherQueue?publisherQueue.resume({confirmed:true,repair:review.repair}):held('publication-unavailable');}
   const review=consume(token,'publication');if(!bundle||!review)return held('publication-review-changed');if(gate()!==true)return held(gate().reason);
   await stopQueue();
   try{const result=await bundle.publisher.publish({canContinue:()=>gate()===true&&epoch()===review.epoch,reviewedConflict:{inventory:review.inventory}});return report(result.sharedStatus==='conflict'?{...result,reason:'shared-conflict-review-required'}:result,'publication');}
   finally{startQueue();}
  }),
  previewConflict:()=>enqueue(async()=>{
   if(gate()!==true||!bundle?.ready)return held(gate().reason||'join-required');
   if(bundle.session.state().localState?.layoutDraft)return held('local-layout-review-required');
   const pending=bundle.session.state().pending;let review;
   if(pending?.mode==='resolution')review={kind:'review',choices:[{id:pending.choice,changes:pending.operation.changes.map(({group})=>({group,value:pending.proposal.groups[group]?{record:pending.proposal.groups[group],structures:pending.proposal.structures}:null}))}]};
   else try{review=await run(b=>b.session.previewConflictResolution());}catch(error){if(error.message==='resolution-one-domain-required'){
    const scan=await bundle.attempts.scan();if(scan.issue||scan.blockers.length||scan.quarantined.length)return held(scan.issue||'shared-input-blocked');const index=inspectSchema3History(scan.records,{vault:registry.state().selected.vault}).index;
    if(index.pending.length||index.issues.length||index.quarantined.length)return held('shared-input-blocked');
    return held(index.frontiers.some(f=>f.heads.length>1)?'multiple-shared-conflicts':'no-shared-conflict');
   }const classified=classifySyncReason(error.message);if(classified)return report({...held(error.message),attention:classified},'review');throw error;}
   if(review.kind!=='review'){if(/budget|graph-incompatible/.test(review.reason??''))report({...review,attention:{kind:/budget/.test(review.reason)?'conflictLimit':'notes',reason:review.reason,action:'recover'}},'review');return review;}
   return {...review,pending:pending?.mode==='resolution',token:reviewToken('conflict',{sessionToken:review.token??null})};
  }),
  confirmConflict:(token,choice)=>enqueue(async()=>{
   if(!bundle)return held('join-required');const review=consume(token,'conflict');if(!review||gate()!==true)return held('resolution-input-changed');
   const reserved=reserveReview();if(!reserved)return held('layout-busy');
   try{
    const result=await run(async b=>{
     if(!b.session.state().pending){const staged=await b.session.confirmConflictResolution(review.sessionToken,choice);if(staged.kind!=='staged')return staged;}
     else if(b.session.state().pending.mode!=='resolution'||b.session.state().pending.choice!==choice)return held('resolution-input-changed');
     return b.session.publish({canContinue:reserved.current});
    });
    report(result,'publication');if(result.kind.startsWith('accepted')&&reserved.current()){reserved.guard.apply(bundle.session.state().accepted.snapshot);await deliver();}return result;
   }finally{reserved.guard.release();}
  }),
  previewExternalSettings:()=>enqueue(async()=>{
   if(!bundle?.ready)return held('join-required');await run(observe);const doc=bundle.session.getLocalDocument(),ext=doc.data.external;
   if(!ext||ext.reviewed)return held('no-external-settings');const review=await run(b=>b.projection.reviewExternal(ext.id));
   return {kind:'settings-review',review,token:reviewToken('external',{document:doc.version,id:ext.id})};
  }),
  confirmExternalSettings:(token,choice)=>enqueue(async()=>{
   if(!bundle)return held('join-required');const r=consume(token,'external');if(!r||bundle.session.getLocalDocument().version!==r.document)return held('external-review-changed');
   const selection=await run(b=>b.projection.reviewExternal(r.id));
   const desired=choice==='use-external'?{...selection.local,...selection.external}:choice==='merge'?selection.proposal:null;
   const result=await run(b=>b.projection.resolveExternal(r.id,{choice}));
   if(desired&&['applied','applied-deferred'].includes(result.kind)&&bundle.scopeBridge&&!equal(createScopeContract(desired.pipeline?.config??{}),bundle.scoped.state().accepted?.contract)){
    const saved=await bundle.scopeBridge.saveSettings(desired,{enabled:false});await deliver();return {...saved,kind:'applied-local-review'};
   }
   await deliver();return result;
  }),
  joinEvidence:()=>enqueue(async()=>bundle?{backup:bundle.session.getJoinBackup(),proof:bundle.session.getJoinProof()}:null),
  confirmJoin:(token,choice)=>enqueue(()=>joinConfirmInternal(token,choice)),
  prepareLocalGraph:({createModel,isCurrent,epoch:expected}={})=>enqueue(async()=>{
   if(bundle?.session.state().initialized){
    // A cold mount must not paint the persisted local layout while the receiver
    // still has to apply the accepted shared layout: that mismatch is what made
    // the graph look reset to its default layout for the first seconds. Seed the
    // in-memory store from the accepted snapshot, reconciled to this payload, so
    // the very first mount is already the shared geometry. This is a read-only
    // adoption: persisting it stays the receiver's job.
    const accepted=bundle.scoped?.state()?.accepted??null;
    if(accepted?.snapshot&&typeof createModel==='function'){
     try{
      const guard=store.reserveExternal(value=>{
       // reconcile() only returns geometry; keep the layout envelope so the
       // store keeps its schemaVersion/revision (the bridge epoch depends on it).
       const reconciled=createModel().reconcile(value)??value;
       return {...value,...reconciled,schemaVersion:value?.schemaVersion??3,revision:Number.isSafeInteger(value?.revision)?value.revision:0};
      });
      if(guard){try{guard.apply(accepted.snapshot);}finally{guard.release();}}
     }catch{/* Seeding is best effort; the receiver still owns the real apply. */}
    }
    return held('already-joined');
   }
   assertSave();
   if(typeof createModel!=='function'||typeof isCurrent!=='function'||expected!==getEpoch()||!isCurrent())return held('graph-changed');
   const current=await source(),raw=current.layoutOverrides;if(raw==null)return {kind:'unchanged'};
   const next=reconcileLocalLayout(raw,createModel);if(!localLayoutChanged(raw,next))return {kind:'unchanged'};
   const guard=store.reserveExternal(x=>x);if(!guard)return held('layout-busy');
   try{
    if(expected!==getEpoch()||!isCurrent())return held('graph-changed');
    next.revision=raw.revision+1;
    const data={...current,layoutOverrides:next,layoutUpgradeOriginal:current.layoutUpgradeOriginal??{version:1,layoutOverrides:copy(raw)}};
    await saveUnjoined(data,{expected:current});guard.apply(next);
    return {kind:'local-reconciled',deferred:expected!==getEpoch()||!isCurrent()};
   }finally{guard.release();}
  }),
  previewHistoricalRestore:({readBackup=async()=>await bundle?.session.getJoinBackup()??await source()}={})=>enqueue(async()=>{
   if(typeof readBackup!=='function')throw Error('historical-backup-options');
   await publisherQueue?.settled();if(!historicalGate())return held('historical-restore-unavailable');
   const before=await historicalBasis(),data=copy(await readBackup()),sourceLayout=readHistoricalLayout(data),currentLayout=store.snapshot();
   const plan=planHistoricalLayout({sourceLayout,currentLayout,createModel:model});
   if(before!==await historicalBasis())return held('historical-restore-changed');
   const token=Object.freeze({});historicalReviews.set(token,{readBackup,hash:await hashValue(data),basis:before,plan,sourceLayout});
   return {kind:'historical-restore-review',token,...copy(plan)};
  }),
  discardHistoricalRestore:token=>historicalReviews.delete(token),
  confirmHistoricalRestore:(token,{groups,destination,backupId}={})=>enqueue(async()=>{
   const r=historicalReviews.get(token);historicalReviews.delete(token);
   if(!r||!groups?.length)return held('historical-restore-selection');
   if(!historicalGate()||r.basis!==await historicalBasis()||r.hash!==await hashValue(await r.readBackup()))return held('historical-restore-changed');
   const fresh=planHistoricalLayout({sourceLayout:r.sourceLayout,currentLayout:store.snapshot(),createModel:model});
   if(!equal(fresh,r.plan))return held('historical-restore-changed');
   const next=mergeHistoricalGroups(store.snapshot(),fresh.rows,groups),joined=!!bundle?.session.state().initialized;
   if(joined){validateSchema3Snapshot(next);if(!probeSchema3Snapshot(next,model).ok)return held('graph-incompatible');}
   const guard=store.reserveExternal(x=>x);if(!guard)return held('layout-busy');
   freezing=true;await stopQueue();
   try{
    const before=await source();
    if(joined){
     const data=await lifecycle.exportRecovery({capture:async value=>{if(bundle?.scoped)value.session.scopedArchive={...await bundle.scoped.exportArchive(),legacyOperations:bundle.rawSession.state().accepted?.operations??[]};return value;}});
     await withExportFolders(destination,backupId,()=>exportRecoveryParts({destination,id:backupId,...data}));await verifyRecoveryExport({source:destination,id:backupId});
    }else await withExportFolders(destination,backupId,()=>writeLocalRecovery(destination,backupId,before));
    await checkpoint('historical:after-backup');
    if(r.basis!==await historicalBasis()||r.hash!==await hashValue(await r.readBackup())||!getGraph()?.isCurrent())return held('historical-restore-changed');
    if(joined){const draft=await run(b=>b.coordinator.stageLayoutDraft(next));await checkpoint('historical:after-draft');guard.apply(next);return {kind:'restore-staged',id:draft.id,backup:destination.location+'/'+backupId};}
    await saveUnjoined({...before,layoutOverrides:next,layoutUpgradeOriginal:before.layoutUpgradeOriginal??{version:1,layoutOverrides:copy(before.layoutOverrides??{schemaVersion:3,revision:0,groups:{},structures:{}})}},{expected:before});guard.apply(next);return {kind:'restored-local',backup:destination.location+'/'+backupId};
   }finally{freezing=false;guard.release();startQueue();}
  }),
  saveLayout:value=>enqueue(async()=>{
   const before=epoch();await refreshBudget();assertSave();
   if(scopeSupport){if(scopeOrigin)await scopeOrigin.mark('layoutEdited');else preScopeOrigin.mark('layoutEdited');}
   if(!bundle?.ready){if(bundle?.session.state().initialized)throw Error('reopen-required');const data=await source(),layout=validateUnjoinedLayoutEdit(data.layoutOverrides,copy(value),model);if(before!==epoch())throw Error('unified-graph-changed');await saveUnjoined({...data,layoutOverrides:layout},{expected:data});return {kind:'saved-local'};}
   const layout=validateSchema3Snapshot(value);if(!probeSchema3Snapshot(layout,model).ok)throw Error('unified-graph-incompatible');
   if(budgetPaused()){if(before!==epoch())throw Error('unified-graph-changed');const data=await source();await saveUnjoined({...data,layoutOverrides:layout},{expected:data});return {kind:'saved-local'};}
   const draft=await run(b=>{if(before!==epoch()||!probeSchema3Snapshot(layout,model).ok)throw Error('unified-graph-changed');return b.coordinator.stageLayoutDraft(layout);});publisherQueue?.notifySaved(draft.id);return {kind:'saved-draft',id:draft.id};
  }),
  saveSettings:(value,{persistScope=false,expectedIntent=null}={})=>enqueue(async()=>{
   if(persistScope&&expectedIntent!==(bundle?.scoped?.state().scopeIntent?.id??null))return held('scope-intent-changed');
   await refreshBudget();assertSave();if(budgetPaused()&&bundle.ready){const current=await source(),unchanged=!scopeSupport||equal(createScopeContract(current.pipeline?.config??{}),createScopeContract(value.pipeline?.config??{}));if(!unchanged){sharedAttention={kind:'capacity',reason:'private-storage-budget',action:'recover'};attentionBundle=bundle;emit();return {kind:'held',reason:'private-storage-budget',action:'recover',attention:{kind:'capacity',reason:'private-storage-budget',action:'recover'}};}const checked=validateSettings({...current,settings:value.settings,pipeline:value.pipeline});await saveUnjoined(checked,{expected:current});sharedAttention={kind:'capacity',reason:'private-storage-budget',action:'recover'};attentionBundle=bundle;emit();return {kind:'saved-local'};}
   if(bundle?.scopeBridge&&bundle.ready){const auth=(()=>{try{return easyAuth?.state()??{authorized:false,enabled:false};}catch{return {authorized:false,enabled:false};}})();const canPublish=!!(auth.authorized&&auth.enabled)&&!closed&&!freezing&&!rotation?.state()&&!registry?.state().pending&&lifecycle?.state().status==='ready'&&writable();const options={enabled:canPublish,writable:gate()===true};
    return persistScope?bundle.scopeBridge.saveWithIntent(value,options,expectedIntent):bundle.scopeBridge.saveSettings(value,options);}if(scopeSupport&&!equal(createScopeContract((await source()).pipeline?.config??{}),createScopeContract(value.pipeline?.config??{}))){if(scopeOrigin)await scopeOrigin.mark('scopeEdited');else preScopeOrigin.mark('scopeEdited');}
   if(!bundle?.ready){const current=await source(),checked=validateSettings({...current,settings:value.settings,pipeline:value.pipeline});await saveUnjoined(checked,{expected:current});return {kind:'saved-local'};}
   const result=await run(async b=>{let draft=b.coordinator.state().settingsDraft;if(!draft)draft=await b.coordinator.beginSettingsDraft();await b.coordinator.updateSettingsDraft(draft.id,value);return b.coordinator.saveSettingsDraft(draft.id);});await deliver();return result;
  }),
  saveUi:(key,value)=>enqueue(async()=>{
   await refreshBudget();assertSave();
   if(budgetPaused()&&bundle.ready){const data=await source();await saveUnjoined({...data,ui:{...data.ui,[key]:String(value)}},{expected:data});sharedAttention={kind:'capacity',reason:'private-storage-budget',action:'recover'};attentionBundle=bundle;emit();return {kind:'saved-local'};}
   if(!bundle?.ready){const data=await source();await saveUnjoined({...data,ui:{...data.ui,[key]:String(value)}},{expected:data});return {kind:'saved-local'};}
   const result=await run(b=>b.coordinator.saveUi(key,value));await deliver();return result;
  }),
  notifyExternalChange(change){
   host.noteExternalChange(change);
   return host.observeExternalChanges();
  },
  noteExternalChange(change){
   // Native vault events also echo our current immutable publication. Ignore
   // epoch invalidation only for its new paths, never an existing consent input.
   // The session still scans/readbacks every byte and validates reviewed inventory.
   const writing=publicationWrite,event=change?.event,path=change?.path;
   const echoed=writing?.bundle===bundle&&!change?.oldPath&&(
    change?.folder===true&&writing.io?.folder===true&&event==='create'&&writing.folders.has(path)&&writing.io.path.startsWith(path)||
    change?.folder===false&&writing.io?.folder===false&&writing.io.path===path&&['create','modify'].includes(event)&&!writing.attempts.has(path)&&(writing.io.scopedNew||bundle?.session.state().pending?.attempts?.includes(path)));
   if(!echoed){externalEpoch++;stateCache=null;}
  },
  observeExternalChanges(){
   return enqueue(async()=>{if(!bundle?.ready)return {kind:'local-input'};const result=await run(observe);await deliver();return result;});
  },
  effective:()=>enqueue(deliver),
   receive:options=>{if(bundle?.scopeBridge)return enqueue(()=>bundle.scopeBridge.resume({externalReserve:options?.reserve,allowContinue:true}));if(gate(false)!==true)return Promise.resolve(held(gate(false).reason));const receiving=bundle;return lifecycle.run(b=>b.session.acceptExternal(options)).then(unwrap).then(r=>receiving===bundle?report(r,'receive'):r);},
  canReceive:()=>gate(false)===true,
  canReviewRotation:()=>!!getGraph()?.isCurrent()&&!getGraph().hidden&&!saveError,
  isExportEvent:(...paths)=>{const present=paths.filter(Boolean);return !!exportFolders&&present.length>0&&present.every(p=>exportFolders.has(p));},
  notifyPathChange(oldPath,newPath,folder){if(!pathChanges.length)pathBasis=bundle?.session.state().accepted?.fingerprint??null;if(pathChanges.length>=64){pathOverflow=true;return report(held('structure-path-budget'),'structure');}pathChanges.push({oldPath,newPath,folder:!!folder});},
  wakeStructure:()=>structureWaiting&&gate()===true?host.graphReady():Promise.resolve({kind:'noop'}),
  graphReady:()=>enqueue(async()=>{
   if(!bundle?.ready)return held('join-required');
   if(bundle.scopeBridge&&!rotation?.state())return bundle.scopeBridge.graphReady();
   const completed=await finishObservedStructure();if(completed.kind!=='noop')return completed;
   const state=bundle.session.state(),draft=state.localState?.layoutDraft;
   if(draft&&draft.baseFingerprint!==state.accepted.fingerprint)return held('layout-draft-review');
   const target=draft?.value??state.accepted.snapshot;
   if(!probeSchema3Snapshot(target,model).ok){
    if(draft||state.pending)return report(held('graph-incompatible'),'structure');
    if(gate()!==true){structureWaiting=true;return report(held('graph-incompatible'),'structure');}
    if(pathOverflow||pathChanges.length&&pathBasis!==state.accepted.fingerprint)return report(held('structure-path-review'),'structure');
    const captured=epoch(),pathCount=pathChanges.length,guard=store.reserveExternal(x=>validateSchema3Snapshot(x));if(!guard){structureWaiting=true;return held('layout-busy');}structureWaiting=false;
    try{
     const scan=await bundle.attempts.scan();if(scan.issue||scan.blockers.length||scan.quarantined.length)return report(held(scan.issue||'shared-input-blocked'),'structure');
     let proposal;
     try{proposal=createLayoutActionAuthor({vault:registry.state().selected.vault,createModel:model}).prepareReconcile({vault:registry.state().selected.vault,sharedScanComplete:true,records:scan.records,appliedIds:state.accepted.appliedIds,localBaseline:state.accepted.snapshot},{pathChanges:copy(pathChanges)});}catch{return report(held('graph-incompatible'),'structure');}
     if(proposal.kind!=='publish')return report(held('graph-incompatible'),'structure');
     // Replicated notes may precede their layout files. Two devices repairing
     // the exact same causal input must author one logical operation, even
     // when they publish different physical attempt paths. Ordinary edits and
     // previously written random-ID history are deliberately unaffected.
     const originalId=proposal.operation.id,operation={...proposal.operation,id:'0'.repeat(32)};
     operation.id=(await syncContentHash('KM-SYNC-STRUCTURE-ID-1\n'+JSON.stringify(copy(operation)))).slice(0,32);
     const existing=scan.records.find(op=>op.id===operation.id);
     if(existing&&!equal(existing,operation))return report(held('structural-id-conflict'),'structure');
     proposal={...proposal,operation,appliedIds:proposal.appliedIds.map(id=>id===originalId?operation.id:id)};
     const shared=planSchema3Transactions([...scan.records.filter(op=>op.id!==operation.id),operation],{vault:registry.state().selected.vault,baseline:proposal.proposal,createModel:model});
     if(shared.status!=='candidate')return report(held('graph-incompatible'),'structure');
     const current=()=>captured===epoch()&&gate()===true;
     if(!current()){structureWaiting=true;return held('graph-incompatible');}
     const result=await run(async b=>{
      if(existing)return b.session.acceptExternal({model,reserve:current});
      await b.session.stage(proposal);pathChanges.splice(0,pathCount);if(!pathChanges.length)pathBasis=null;return b.session.publish({canContinue:current});
     });
     if(existing&&result.kind.startsWith('accepted')){pathChanges.splice(0,pathCount);if(!pathChanges.length)pathBasis=null;}
     if(result.kind.startsWith('accepted')&&current()){guard.apply(bundle.session.state().accepted.snapshot);await deliver();}
     return report(result,'structure');
    }finally{guard.release();}
   }
   pathChanges.length=0;pathBasis=null;pathOverflow=false;structureWaiting=false;
   const guard=store.reserveExternal(x=>validateSchema3Snapshot(x));if(!guard){structureWaiting=true;return held('layout-busy');}
   try{guard.apply(target);}finally{guard.release();}return {kind:'projected'};
  }),
  finishObservedStructure:()=>enqueue(finishObservedStructure),
  resumePublication:options=>{
   // Scoped consent is granted only by confirmPublication after token validation.
   const resumeQueue=()=>publisherQueue.resume(bundle?.scopeBridge?{}:options);
   if(!bundle?.session.state().pending){
    // No pending publication, but a journaled layout draft may exist whose
    // geometry already equals the accepted snapshot (a structure acceptance can
    // move the fingerprint while keeping the layout). Resuming must settle that
    // draft instead of leaving a permanent review banner for identical layout.
    if(bundle?.scopeBridge)return enqueue(async()=>{
     const dropped=await bundle.scopeBridge.dropRedundantLayoutDraft();
     if(dropped.kind==='cleared')return report({kind:'cleared',reason:'redundant-layout-draft-cleared'},'layout');
     return publisherQueue?resumeQueue():held('publication-unavailable');
    });
    return publisherQueue?resumeQueue():Promise.resolve(held('publication-unavailable'));
   }
   return enqueue(async()=>{const completed=await finishObservedStructure();if(completed.kind!=='noop')return completed;return publisherQueue?resumeQueue():held('publication-unavailable');});
  },
  async disable(){if(rotation?.state())return held('rotation-review-required');if(registry?.state().pending)return held('selection-review-required');freezing=true;await stopQueue();return enqueue(async()=>{try{await lifecycle?.disable();bundle=null;await lifecycle?.openLocal();return {kind:'disabled'};}finally{freezing=false;}});},
  enable:()=>enqueue(async()=>{if(rotation?.state())return held('rotation-review-required');if(!registry?.state().selected)return held('selection-required');if(registry.state().pending)return held('selection-review-required');await stopQueue();await lifecycle.enable(registry.state().selected.vault);startQueue();return {kind:'enabled'};}),
  // One-switch easy setup. startEasySync is the only entry that persists a fresh
  // authorization; resumeEasySync continues an existing one without expanding it.
  // Both run inside a single host task and call internal forms only (no nested
  // public enqueue, which would deadlock the serial queue).
  startEasySync:()=>enqueue(async()=>{await ensure();await easyAuth.authorize();return easyResume({reenable:true});}),
  resumeEasySync:()=>enqueue(async()=>{await ensure();if(!easyAuth.state().authorized){easy.phase='idle';easy.reason=null;return held('easy-sync-not-authorized');}return easyResume({reenable:false});}),
  // Recovery used to be terminal: `recovery-required` blocked every command and
  // only a restart (or nothing at all, if the cause was deterministic) cleared
  // it. Re-open the same durable connection instead, so a transient shared-read
  // failure costs one tap rather than the whole session.
  retrySync:()=>enqueue(async()=>{
   if(!lifecycle)return held('publication-unavailable');
   if(scopeOriginFailure)throw scopeOriginFailure.cause;
   const current=lifecycle.state().status;
   if(current!=='recovery-required'){if(error){error=null;stateCache=null;emit();}return {kind:'recovered',status:current};}
   try{
    const opened=await lifecycle.retry();error=null;stateCache=null;emit();
    if(opened.status==='disabled'||!easyAuth?.state().authorized)return {kind:'recovered',status:opened.status};
    return easyResume({reenable:false});
   }catch(cause){error=String(cause?.message??cause);stateCache=null;emit();throw cause;}
  }),
  stopEasySync:()=>enqueue(async()=>{
   await ensure();
   if(rotation?.state())return held('rotation-review-required');
   if(registry.state().pending)return held('selection-review-required');
   if(easyAuth.state().authorized)await easyAuth.setEnabled(false);
   freezing=true;await stopQueue();
   try{await lifecycle?.disable();bundle=null;await lifecycle?.openLocal();easy.phase='off';easy.reason=null;return {kind:'disabled'};}finally{freezing=false;}
  }),
  easySyncState:()=>{
   let authorization={authorized:false,enabled:false};try{authorization=easyAuth?.state()??authorization;}catch{authorization={authorized:false,enabled:false};}
   const active=easy.phase==='active';
   return {phase:easy.phase,reason:active?easyActiveReason():easy.reason,candidates:easy.candidates,target:easy.target,authorization,selected:registry?.state().selected??null,status:host.state().status};
  },
  async settled(){await tail.catch(()=>{});await publisherQueue?.settled();await lifecycle?.settled();},
  async close(){if(closed)return;freezing=true;scopeSupport?.cancel?.();await stopQueue();await tail.catch(()=>{});try{await lifecycle?.close();}finally{closed=true;stopLayoutIdle();bundle=null;await registry?.close();listeners.clear();}},
 };
 for(const name of ['saveLayout','saveSettings','saveUi']){const save=host[name];host[name]=(...args)=>save(...args).then(r=>{saveError=null;emit();if(r?.deferred)setTimeout(()=>{void host.resumePublication().catch(()=>{});},600);return r;},e=>{saveError=String(e?.message??e);emit();throw e;});}
 // Restore only an existing authenticated selection. A copied data.json or a
 // fresh vault cannot mint a connection or silently initialize an empty receipt.
 if(app.loadLocalStorage(pluginId+':sync-connections-v1')!==null){try{await ensure();}catch(e){error=String(e?.message??e);}}
 return host;
}
