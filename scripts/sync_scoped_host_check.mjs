import assert from 'node:assert/strict';
import {createUnifiedSyncHost} from '../src/sync/obsidian-unified-host.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
import {buildGraph,selectGraphFiles,pipelineConfig} from '../dist/pipeline.mjs';
import {fixture} from './sync-auto-publish-test-helpers.mjs';
import {testLocalApp,testLockManager,testMemoryStore} from './sync-host-test-helpers.mjs';
import {validateTestSettings} from './sync-settings-test-helpers.mjs';
import {applySharedScope,createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
const transport=await fixture(),files=['A','B'].map(n=>({path:'Synthetic/'+n+'.md',text:'# First\nBody\n# Second\n'}));
async function device(config,fresh,language='en',sharedAdapter=transport.adapter){
 const app=testLocalApp(),backends=new Map();let raw=validateTestSettings({settings:{language},pipeline:{config}}),active=structuredClone(raw),epoch=0;
 const g=cfg=>buildGraph({files,config:cfg}),freshModel=cfg=>{const p=g(cfg);return createLayoutModel(p.nodes,p.meta.layout_root_radius);};
 const prepareScope=async (contract,{knownFiles=[]}={})=>{const cfg=applySharedScope(active.pipeline.config,contract),payload=g(cfg);return {missingKnownFiles:selectGraphFiles(knownFiles.map(path=>({path})),pipelineConfig(cfg)).files.map(f=>f.path).filter(path=>!payload.nodes.some(n=>n.kind==='note'&&n.path===path)),payload,createModel:()=>freshModel(cfg),graphBasis:await createGraphBasis({files:payload.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:payload.nodes,compatibility:createScopeContract(cfg).compatibility})};};
 const open=()=>createUnifiedSyncHost({app,pluginId:'scoped-host-test',adapter:sharedAdapter,locks:testLockManager(),readSource:async()=>structuredClone(raw),saveUnjoined:async v=>{raw=structuredClone(v);active=structuredClone(v);},createStore:createLayoutStore,validateSettings:validateTestSettings,openBackend:async({vault})=>{if(!backends.has(vault))backends.set(vault,testMemoryStore());return backends.get(vault);},getGraph:()=>({isCurrent:()=>true,hidden:false,createModel:()=>freshModel(active.pipeline.config)}),getEpoch:()=>epoch,onData:async v=>{if(JSON.stringify(v.pipeline)!==JSON.stringify(active.pipeline))epoch++;active=structuredClone(v);},scopeSupport:{fresh,prepareScope}});
 let host=await open();
 return {get host(){return host},async reopen(){await host.close();host=await open();await host.resumeEasySync();},setSource:v=>raw=structuredClone(v),active:()=>active,raw:()=>raw,graph:()=>g(active.pipeline.config),model:()=>freshModel(active.pipeline.config),async close(){await host.close();}};
}
const pc=await device({include:['Synthetic/A.md']},false,'zh');
assert.equal(typeof pc.host.scopeState,'function','production unified host must expose range-aware coordination');
await pc.host.startEasySync();assert.ok(pc.host.scopeState().accepted,'first device establishes scoped history');
const mobile=await device({include:['**']},true,'en');assert.equal((await mobile.host.diagnostics()).scope,null,'Unjoined diagnostics do not create a scoped session');await mobile.host.startEasySync();
assert.deepEqual(mobile.active().pipeline.config.include,['Synthetic/A.md'],'pristine mobile adopts PC custom range without selection');
assert.equal(mobile.active().settings.language,'en','local language remains local');
const pristineOrigin={version:1,scopeEdited:false,layoutEdited:false,restored:false,uncertain:false};
const mobileJoinEvidence=(await mobile.host.diagnostics()).scope.joinEvidence;
assert.deepEqual(mobileJoinEvidence,{freshAtLoad:true,preOrigin:{fresh:true,bound:true,provenance:pristineOrigin},origin:{fresh:true,healthy:true,provenance:pristineOrigin}},'Native reports must explain pristine/unknown/worked classification using only bounded facts');
const pcJoinEvidence=(await pc.host.diagnostics()).scope.joinEvidence;
assert.equal(pcJoinEvidence.freshAtLoad,false);
assert.equal(pcJoinEvidence.origin.fresh,false);
assert.equal(pcJoinEvidence.origin.provenance.uncertain,true);
assert.deepEqual(Object.keys(pcJoinEvidence.origin).sort(),['fresh','healthy','provenance'],'No raw device origin/identity or localStorage payload');

// Real Vault events can arrive while our immutable scoped file write is active.
// An own scoped attempt has no legacy session.pending.attempts entry.
const originalWrite=transport.adapter.writeBinary,ownEchoes=[];
transport.adapter.writeBinary=async function(path,bytes){
 await originalWrite.call(this,path,bytes);
 if(path.includes('/scoped-v1/'))ownEchoes.push(pc.host.notifyExternalChange({event:'create',path,folder:false}));
};
const beforeOwnEpoch=pc.host.state().externalEpoch;
const next=structuredClone(pc.active());next.pipeline.config.include=['**'];
const ownSaved=await pc.host.saveSettings({settings:next.settings,pipeline:next.pipeline});
assert.equal(ownSaved.kind,'saved','Own scoped create echo must not turn Save and apply into '+ownSaved.reason);
await Promise.all(ownEchoes);await pc.host.settled();
assert.equal(pc.host.state().externalEpoch,beforeOwnEpoch,'Only the active owned I/O echo can leave the epoch unchanged');
assert.equal(pc.host.scopeState().pending,null);
const beforeOriginReport=structuredClone(pc.host.scopeState());
assert.equal((await pc.host.diagnostics()).scope.joinEvidence.origin.provenance.scopeEdited,true,'Reports distinguish saved work from unknown origin');
assert.deepEqual(pc.host.scopeState(),beforeOriginReport,'Diagnostics never repair or rewrite accepted scoped state');

transport.adapter.writeBinary=originalWrite;
// An existing input touched during I/O, or even the own path after I/O,
// still revokes this publication. Never ignore paths for a grace period.
const scopeDir='Knowledge Map Sync/scoped-v1/'+pc.host.state().selected.vault+'/ops';
for(const kind of ['existing-during-io','own-after-io']){
 const previous=structuredClone(pc.host.scopeState().accepted),beforeEpoch=pc.host.state().externalEpoch;
 const existingPath=(await transport.adapter.list(scopeDir)).files[0],readBinary=transport.adapter.readBinary,notifications=[];
 let allocated=null,echoed=false;
 transport.adapter.writeBinary=async function(path,bytes){
  await originalWrite.call(this,path,bytes);allocated=path;
  if(kind==='existing-during-io')notifications.push(pc.host.notifyExternalChange({event:'modify',path:existingPath,folder:false}));
 };
 transport.adapter.readBinary=async function(path){
  const value=await readBinary.call(this,path);
  if(kind==='own-after-io'&&allocated===path&&!echoed){echoed=true;notifications.push(pc.host.notifyExternalChange({event:'modify',path,folder:false}));}
  return value;
 };
 const proposed=structuredClone(pc.active());proposed.pipeline.config.include=kind==='existing-during-io'?['Synthetic/A.md']:['**'];
 const held=await pc.host.saveSettings({settings:proposed.settings,pipeline:proposed.pipeline});
 // A vault echo during this save's own I/O is transient: the intent is durable
 // locally, so the save reports a deferred publication instead of an error the
 // user would have to clear by clicking Save a second time.
 assert.equal(held.kind,'saved-deferred',kind);assert.equal(held.reason,'scoped-input-changed',kind);assert.equal(held.deferred,true,kind);
 assert.equal(held.attention?.kind,'updating',kind);
 assert.deepEqual(pc.host.scopeState().accepted,previous,'Real invalidation cannot accept a stale proposal');
 assert.ok(pc.host.state().externalEpoch>beforeEpoch);
 const pendingId=pc.host.scopeState().pending.id;
 transport.adapter.writeBinary=originalWrite;transport.adapter.readBinary=readBinary;
 await Promise.all(notifications);await pc.host.resumeEasySync();
 assert.equal(pc.host.scopeState().pending,null);assert.equal(pc.host.scopeState().accepted.scopeRef,pendingId,'Retry retains the same durable operation');
 assert.deepEqual(pc.host.scopeState().accepted.contract.scope.include,proposed.pipeline.config.include,'The deferred save eventually publishes the requested scope without another click');
}

await mobile.host.resumeEasySync();await mobile.host.receive();assert.deepEqual(mobile.active().pipeline.config.include,['**']);
const graph=pc.graph(),m=createLayoutModel(graph.nodes,graph.meta.layout_root_radius),editor=createLayoutEditor(graph.nodes,graph.meta.layout_root_radius),node=graph.nodes.find(n=>n.kind==='heading'&&n.path==='Synthetic/A.md'&&n.title==='Second');
editor.begin(node.id);editor.move(node.x+1,node.y+1);editor.commit();const group=m.groupKey(node.id);let edit;await createLayoutStore(pc.host.store.snapshot(),async v=>{edit=v;}).command({},'edit',group,m.capture(group));
await pc.host.saveLayout(edit);await pc.host.settled();await mobile.host.receive();
assert.deepEqual(mobile.host.scopeState().accepted.snapshot.groups,pc.host.scopeState().accepted.snapshot.groups,'real saved layout follows scope-aware causal channel');
files.push({path:'Synthetic/C.md',text:'# New\n'});for(const d of [pc,mobile])d.host.notifyGraphChange({event:'create',path:'Synthetic/C.md',folder:false});
await Promise.all([pc.host.graphReady(),mobile.host.graphReady()]);for(let n=0;n<2;n++){await pc.host.resumeEasySync();await mobile.host.resumeEasySync();}
assert.equal(pc.host.scopeState().accepted.graphBasis.files.length,3,'normal file addition publishes and converges rather than waiting forever');
assert.deepEqual(pc.host.scopeState().accepted.graphBasis,mobile.host.scopeState().accepted.graphBasis);
files[1].text='# First\nBody\n# Revised\n';for(const d of [pc,mobile])d.host.notifyGraphChange({event:'modify',path:'Synthetic/B.md',folder:false});
await pc.host.graphReady();await mobile.host.receive();assert.deepEqual(pc.host.scopeState().accepted.graphBasis,mobile.host.scopeState().accepted.graphBasis,'unambiguous heading evolution converges');
files[0].path='Synthetic/Renamed.md';for(const d of [pc,mobile]){d.host.notifyPathChange('Synthetic/A.md','Synthetic/Renamed.md',false);d.host.notifyGraphChange({event:'rename',path:'Synthetic/Renamed.md',oldPath:'Synthetic/A.md',folder:false});}
await pc.host.graphReady();await mobile.host.receive();assert.ok(pc.host.scopeState().accepted.graphBasis.files.some(f=>f.path==='Synthetic/Renamed.md'),'observed rename updates basis');
assert.deepEqual(pc.host.scopeState().accepted.snapshot.groups,mobile.host.scopeState().accepted.snapshot.groups,'renamed manual group remains consistent');
// A missed rename must not silently pair an unrelated incoming file.
files[0].path='Synthetic/Offline.md';
await pc.reopen();await mobile.reopen();
await pc.host.receive();
assert.equal(pc.host.state().attention.reason,'waiting-note');
const stale=await pc.host.previewRename();
assert.equal(stale.kind,'rename-review');
assert.equal(stale.oldPath,'Synthetic/Renamed.md');
files.push({path:'Synthetic/Other.md',text:'# Other'});
assert.equal((await pc.host.confirmRename(stale.token,'Synthetic/Offline.md')).kind,'held');
assert.ok(pc.host.scopeState().accepted.graphBasis.files.some(f=>f.path===stale.oldPath));
files.pop();
assert.equal((await pc.host.confirmRename(stale.token,'Synthetic/Offline.md')).kind,'held','a consumed review cannot be replayed');
const review=await pc.host.previewRename();
assert.deepEqual(review.paths,['Synthetic/Offline.md']);
const confirmed=await pc.host.confirmRename(review.token,review.paths[0]);assert.equal(confirmed.kind,'accepted');
assert.equal(pc.host.state().attention,null);
assert.ok(pc.host.scopeState().accepted.graphBasis.files.some(f=>f.path===files[0].path));
assert.ok(Object.keys(pc.host.scopeState().accepted.snapshot.groups).length);
const renamed=pc.host.scopeState().accepted.snapshot.groups;
await pc.reopen();
assert.deepEqual(pc.host.scopeState().accepted.snapshot.groups,renamed,'confirmed layout survives restart');
await mobile.host.receive();
assert.deepEqual(pc.host.scopeState().accepted.snapshot.groups,mobile.host.scopeState().accepted.snapshot.groups);
files.pop();for(const d of [pc,mobile])d.host.notifyGraphChange({event:'delete',path:'Synthetic/C.md',folder:false});
await pc.host.graphReady();await mobile.host.receive();assert.equal(pc.host.scopeState().accepted.graphBasis.files.length,2,'observed deletion permits a complete structural update');
const savedFile=files.pop(),priorScope=pc.host.scopeState().accepted;
const changedRange=structuredClone(pc.active());changedRange.pipeline.config.exclude=['Missing/**'];
const partialSave=await pc.host.saveSettings({settings:changedRange.settings,pipeline:changedRange.pipeline});
assert.equal(partialSave.kind,'held','scope save must not publish a partial graph while known selected notes are absent');
assert.deepEqual(pc.host.scopeState().accepted,priorScope);files.push(savedFile);
await mobile.host.stopEasySync();const offline=structuredClone(mobile.active());offline.pipeline.config.include=['Synthetic/B.md'];
await mobile.host.saveSettings({settings:offline.settings,pipeline:offline.pipeline});assert.deepEqual(mobile.active().pipeline.config.include,['Synthetic/B.md'],'off-period range edits stay usable locally');
await mobile.host.startEasySync();assert.ok(mobile.host.state().attention,'off-period local scope work requires review');
const localReview=await mobile.host.previewScope();assert.equal(localReview.kind,'review');assert.ok(localReview.options.some(o=>o.id==='local'));
const scopeBeforeExternal=pc.host.scopeState().accepted,external=structuredClone(pc.raw());external.pipeline.config.include=['Synthetic/B.md'];pc.setSource(external);
await pc.host.notifyExternalChange();const externalReview=await pc.host.previewExternalSettings();assert.equal(externalReview.kind,'settings-review');
const externalResult=await pc.host.confirmExternalSettings(externalReview.token,'use-external');
assert.equal(externalResult.kind,'applied-local-review','external range choice becomes protected local work, not an unsolicited shared decision');
assert.deepEqual(pc.host.scopeState().accepted,scopeBeforeExternal);assert.deepEqual(pc.active().pipeline.config.include,['Synthetic/B.md']);
const sharedDecision=await mobile.host.confirmScope(localReview.token,localReview.options.find(o=>o.id!=='local').id);assert.ok(['accepted','accepted-deferred'].includes(sharedDecision.kind));
await mobile.host.receive();const backup={...testMemoryStore(),location:'Synthetic Recovery'},backupId='f'.repeat(32);
assert.equal((await mobile.host.exportRecovery({destination:backup,id:backupId})).kind,'exported');
const restoration=await mobile.host.previewScopeRestore({source:backup,id:backupId});assert.equal(restoration.kind,'review');assert.ok(restoration.options.length);
const restoreOption=restoration.options.find(o=>!o.blocked);assert.ok(restoreOption);
const installation=mobile.host.state().installation;
assert.equal((await mobile.host.confirmScopeRestore(restoration.token,restoreOption.id)).kind,'restored-local');
assert.equal(mobile.host.state().installation,installation);assert.ok(mobile.host.scopeState().localScopeDraft);
await pc.close();await mobile.close();await transport.close();
const isolated=await fixture(),advanced=await device({include:['**']},false,'en',isolated.adapter);
await advanced.host.startEasySync();await advanced.host.saveLayout(priorScope.snapshot);await advanced.host.settled();
const advancedBackup={...testMemoryStore(),location:'Synthetic Advanced'},advancedId='e'.repeat(32);
assert.equal((await advanced.host.exportRecovery({destination:advancedBackup,id:advancedId})).kind,'exported');
const rotation=await advanced.host.previewRotation({destination:advancedBackup,id:advancedId,choice:'accepted'});assert.equal(rotation.kind,'rotation-review');
assert.equal((await advanced.host.confirmRotation(rotation.token)).kind,'rotated','scoped active source still preserves existing explicit rotation workflow');
await advanced.host.resumeEasySync();await advanced.host.stopEasySync();
const downgradeBackup={...testMemoryStore(),location:'Synthetic Compatibility'},downgradeId='d'.repeat(32);
await advanced.host.exportRecovery({destination:downgradeBackup,id:downgradeId});
const rollback=await advanced.host.previewRollback({destination:downgradeBackup,id:downgradeId,choice:'accepted'});assert.equal(rollback.kind,'rollback-review');
assert.equal((await advanced.host.confirmRollback(rollback.token)).kind,'compatibility-exported');
await advanced.close();await isolated.close();

// Two views of the same transport fork after a common accepted scope.
const fork=await fixture(),views=[{visible:null},{visible:null}];
const scopedView=view=>({...fork.adapter,
 async list(path){const listing=await fork.adapter.list(path);return view.visible&&path.includes('/scoped-v1/')?{...listing,files:listing.files.filter(f=>view.visible.has(f))}:listing;},
 async writeBinary(path,bytes){await fork.adapter.writeBinary(path,bytes);view.visible?.add(path);}
});
const left=await device({include:['**']},false,'en',scopedView(views[0]));await left.host.startEasySync();
const right=await device({include:['**']},true,'en',scopedView(views[1]));await right.host.startEasySync();
const dir='Knowledge Map Sync/scoped-v1/'+left.host.state().selected.vault+'/ops',common=(await fork.adapter.list(dir)).files;
for(const view of views)view.visible=new Set(common);
for(const [index,d]of [left,right].entries()){
 const draft=structuredClone(d.active());draft.pipeline.config.exclude_rules=[{kind:'note',path:files[index].path}];
 assert.equal((await d.host.saveSettings({settings:draft.settings,pipeline:draft.pipeline})).kind,'saved');
}
for(const view of views)view.visible=null;
for(const d of [left,right]){
 const accepted=structuredClone(d.host.scopeState().accepted);
 await d.host.resumeEasySync();await d.host.receive();
 assert.equal(d.host.state().attention.kind,'conflict','A valid range fork must keep its review classification after receive');
 assert.equal(d.host.state().attention.action,'scope');
 const preview=await d.host.previewScope();assert.equal(preview.kind,'review');assert.equal(preview.options.length,2);
 await d.host.discardScope(preview.token);assert.deepEqual(d.host.scopeState().accepted,accepted);
 assert.equal(d.host.state().attention.action,'scope');
}
// A real logical ID collision must stay inspection-only, never a review choice.
const stableLeft=structuredClone(left.host.scopeState().accepted),id=right.host.scopeState().accepted.scopeRef;
assert.ok(!stableLeft.recordRefs.some(ref=>ref.id===id),'Target an unaccepted remote ID so anchor checks cannot mask the collision planner');
const originalPath=(await fork.adapter.list(dir)).files.find(p=>p.split('/').at(-1).startsWith(id+'.'));
const altered=JSON.parse(new TextDecoder().decode(await fork.adapter.readBinary(originalPath)));altered.intent='structure';
const {syncContentHash:collisionHash}=await import('../src/sync/persistence-prototype.mjs');
const alteredText=JSON.stringify(altered),hash=await collisionHash(alteredText);
await fork.adapter.writeBinary(dir+'/'+id+'.'+hash+'.'+'f'.repeat(32)+'.json',new TextEncoder().encode(alteredText).buffer);
await left.host.resumeEasySync();await left.host.receive();
assert.equal(left.host.state().attention.kind,'damaged');assert.equal(left.host.state().attention.reason,'scoped-id-conflict');
assert.notEqual((await left.host.previewScope()).kind,'review');assert.deepEqual(left.host.scopeState().accepted,stableLeft);
await left.close();await right.close();await fork.close();
// A saved off-period layout must survive explicit publication review while
// the peer has changed the range. Confirmation cannot reject its own fresh token.
files.push({path:'Welcome.md',text:'Welcome'});
const offTransport=await fixture(),offPc=await device({include:['**'],exclude_rules:[{kind:'note',path:files[1].path}]},false,'en',offTransport.adapter);
await offPc.host.startEasySync();
const offMobile=await device({include:['**']},true,'en',offTransport.adapter);await offMobile.host.startEasySync();await offMobile.host.stopEasySync();
const offGraph=offMobile.graph(),offModel=createLayoutModel(offGraph.nodes,offGraph.meta.layout_root_radius),offEditor=createLayoutEditor(offGraph.nodes,offGraph.meta.layout_root_radius),offNode=offGraph.nodes.find(n=>n.path==='Welcome.md'),offGroup=offModel.groupKey(offNode.id);
offEditor.begin(offNode.id);offEditor.move(offNode.x-60,offNode.y-60);offEditor.commit();
await offMobile.host.store.command({},'edit',offGroup,offModel.capture(offGroup));await offMobile.host.settled();
let offDraft=structuredClone(offMobile.host.state().session.localState.layoutDraft);const offAccepted=structuredClone(offMobile.host.scopeState().accepted);
assert.ok(offDraft);
const offRange=structuredClone(offPc.active());offRange.pipeline.config.exclude_rules=[];
assert.equal((await offPc.host.saveSettings({settings:offRange.settings,pipeline:offRange.pipeline})).kind,'saved');
await offMobile.host.startEasySync();assert.equal(offMobile.host.state().attention.action,'publish');
const cancelledReview=await offMobile.host.previewPublication();offMobile.host.discardReview(cancelledReview.token);
assert.deepEqual(offMobile.host.state().session.localState.layoutDraft,offDraft,'Cancel retains the saved off-period draft');
assert.equal((await offMobile.host.confirmPublication(cancelledReview.token)).reason,'publication-review-changed','Cancelled consent cannot be reused');
const changedReview=await offMobile.host.previewPublication();
offEditor.begin(offNode.id);offEditor.move(offNode.x-25,offNode.y-25);offEditor.commit();
await offMobile.host.store.command({},'edit',offGroup,offModel.capture(offGroup));await offMobile.host.settled();
offDraft=structuredClone(offMobile.host.state().session.localState.layoutDraft);
assert.equal((await offMobile.host.confirmPublication(changedReview.token)).reason,'publication-review-changed','A newer saved draft invalidates prior consent');
const epochReview=await offMobile.host.previewPublication();
const offDir='Knowledge Map Sync/scoped-v1/'+offMobile.host.state().selected.vault+'/ops';
await offMobile.host.notifyExternalChange({event:'modify',path:(await offTransport.adapter.list(offDir)).files[0],folder:false});
assert.equal((await offMobile.host.confirmPublication(epochReview.token)).reason,'publication-review-changed','An external input event invalidates prior consent');
assert.deepEqual(offMobile.host.state().session.localState.layoutDraft,offDraft);
const offReview=await offMobile.host.previewPublication();assert.equal(offReview.kind,'publication-review');
const offConfirmed=await offMobile.host.confirmPublication(offReview.token);
assert.notEqual(offConfirmed.reason,'publication-review-changed','A fresh unchanged publication token must authorize its saved draft');
await offMobile.host.settled();await offMobile.host.graphReady();
assert.deepEqual(offMobile.host.store.snapshot().groups,offDraft.value.groups,'Unresolved range competition must retain the local draft geometry');
assert.deepEqual(offMobile.host.scopeState().accepted,offAccepted,'Publication does not silently choose the peer range');
assert.equal(offMobile.host.state().attention.action,'scope','Confirmed saved work must proceed to paired range/layout review rather than looping');
const offPaired=await offMobile.host.previewScope();assert.equal(offPaired.kind,'review');assert.equal(offPaired.options.length,2);
assert.ok(offPaired.options.some(o=>JSON.stringify(o.snapshot.groups)===JSON.stringify(offDraft.value.groups)),'The saved draft remains a selectable paired layout');
const offPendingId=offMobile.host.scopeState().pending.id;
await offMobile.host.discardScope(offPaired.token);
for(let n=0;n<3;n++){await offMobile.host.graphReady();await offMobile.host.receive();}
assert.equal(offMobile.host.scopeState().pending.id,offPendingId,'Repeated wakeups retain the same durable publication');
assert.equal(offMobile.host.state().attention.action,'scope');
assert.deepEqual(offMobile.host.store.snapshot().groups,offDraft.value.groups);
const offDecision=await offMobile.host.previewScope(),offChoice=offDecision.options.find(o=>JSON.stringify(o.snapshot.groups)===JSON.stringify(offDraft.value.groups));
assert.ok(offChoice);
assert.ok(['accepted','accepted-deferred'].includes((await offMobile.host.confirmScope(offDecision.token,offChoice.id)).kind));
await offMobile.host.graphReady();await offPc.host.receive();
assert.deepEqual(offMobile.host.scopeState().accepted.snapshot.groups,offDraft.value.groups);
assert.equal(offMobile.host.state().session.localState.layoutDraft,null);
assert.deepEqual(offPc.host.scopeState().accepted.contract,offMobile.host.scopeState().accepted.contract);
assert.deepEqual(offPc.host.scopeState().accepted.snapshot.groups,offDraft.value.groups);
assert.equal(offPc.host.state().attention,null);assert.equal(offMobile.host.state().attention,null);
await offPc.close();await offMobile.close();await offTransport.close();files.pop();
console.log('Real unified host: pristine adoption, local preference isolation, scope save/receive, layout publication and off-period protection passed.');
