// Independent unified candidate. No suite/fixture identity and no default
// product entry replacement. U4 supplies the user-facing connection controls.
const {Modal,Notice,Platform,apiVersion,setIcon}=require('obsidian');
const {BasePlugin,selectGraphFiles:scopeSelectFiles,createVaultScopePreview:makeScopeMembershipPreview,buildVaultGraph,decodeGraphPayload,createLayoutModel,createLayoutStore,validateGraphSettings,applyCandidateData,t}=loadProbeModule('knowledge-map-host');
const {mountObsidianSyncSettings}=loadProbeModule('src/sync/obsidian-sync-settings.mjs');
const {createSyncOnboarding}=loadProbeModule('src/sync/sync-first-use.mjs');
const {mountObsidianSyncNotice}=loadProbeModule('src/sync/obsidian-sync-notice.mjs');
const {mountObsidianEasySettings}=loadProbeModule('src/sync/obsidian-easy-settings.mjs');
const {createUnifiedSyncHost}=loadProbeModule('src/sync/obsidian-unified-host.mjs');
const {openIndexedDbSyncStore}=loadProbeModule('src/sync/indexeddb-store-prototype.mjs');
const {startObsidianLayoutReceiver}=loadProbeModule('src/sync/obsidian-layout-receiver.mjs');
const {cloneBoundedSyncJson}=loadProbeModule('src/sync/causal-prototype.mjs');
const {applySharedScope,createScopeContract}=loadProbeModule('src/sync/scope-contract.mjs');
const {createGraphBasis}=loadProbeModule('src/sync/graph-basis.mjs');
const {summarizeScopeImpact}=loadProbeModule('src/sync/scope-impact.mjs');
const {installDialogDismiss}=loadProbeModule('src/sync/dialog-dismiss.mjs');
const {preserveSettingsViewport}=loadProbeModule('src/sync/settings-viewport.mjs');
const canonical=value=>JSON.stringify(cloneBoundedSyncJson(value));
// Startup watchdog: the first projection read is allowed to finish in the
// background, but it must never hold up the plugin's onload long enough for
// Obsidian to report "taking long to load" and offer to disable the plugin.
const STARTUP_DEADLINE_MS=2000;
const settleStartup=(promise,ms)=>{
  // Synthetic hosts may not expose timers; there the wait keeps its full
  // semantics instead of being given up early.
  if(typeof setTimeout!=='function')return promise.then(()=>'ready');
  return new Promise((resolve,reject)=>{
    let settled=false;
    const timer=setTimeout(()=>{if(settled)return;settled=true;resolve('deferred');},ms);
    promise.then(()=>{if(settled)return;settled=true;clearTimeout(timer);resolve('ready');},error=>{if(settled)return;settled=true;clearTimeout(timer);reject(error);});
  });
};
module.exports=class KnowledgeMapUnifiedCandidate extends BasePlugin{
  async onload(){
   const initialData=await this.loadData(),hadConnection=this.app.loadLocalStorage(this.manifest.id+':sync-connections-v1')!=null,hadAuthorization=this.app.loadLocalStorage(this.manifest.id+':easy-sync-v1')!=null;
   
  const notices=new Map(),rebuildingReviews=new Map();
  // A range change rebuilds the graph, but the live review must retain its
  // stale token and refresh controls until the user closes it or the view ends.
  const detachNotice=view=>{const notice=notices.get(view),modal=notice?.takeReview();if(modal)rebuildingReviews.set(view,modal);notice?.close();notices.delete(view);};
  const closeRebuildingReview=view=>{rebuildingReviews.get(view)?.close();rebuildingReviews.delete(view);};
  const openSyncSettings=()=>{this.app.setting?.open();this.app.setting?.openTabById(this.manifest.id);this.syncSettingsPanel?.openAttention();};
  const views=new Map(),graph=()=>views.size===1?[...views.values()][0]:null;
  let receiver=null,receiverVault=null,host;const documents=new WeakSet();
  // Coalesced easy-sync wake: only when this device already authorized, debounced,
  // single-flight, and never re-triggered by its own waiting result (no self-loop).
  let easyTimer=null,easyRunning=false;
  const easyWin=()=>this.app.workspace?.containerEl?.ownerDocument?.defaultView??globalThis;
  const runEasy=async()=>{if(easyRunning||!host)return;easyRunning=true;try{await host.resumeEasySync();}catch(error){console.warn('[Knowledge Map easy]',error);}finally{easyRunning=false;}};
  // A vault-wide sync client touches thousands of files; each touch used to
  // schedule an easy-sync pass 250ms later, so the pass ran back-to-back on a
  // large library. Coalesce into a longer quiet window instead.
  const scheduleEasy=()=>{if(this.app.loadLocalStorage(this.manifest.id+':easy-sync-v1')===null)return;const win=easyWin();win.clearTimeout(easyTimer);easyTimer=win.setTimeout(()=>{easyTimer=null;void runEasy();},300);};
  // Classify each event immediately, while the writer still knows whether
  // it owns this I/O. Only debounce the expensive full-state observation.
  let externalTimer=null,appliedKey=null;
  const scheduleExternalChange=change=>{
   if(!host)return;
   host.noteExternalChange(change);
   const win=easyWin();win.clearTimeout(externalTimer);
   externalTimer=win.setTimeout(()=>{
    externalTimer=null;
    if(host)void host.observeExternalChanges().catch(error=>console.warn('[Knowledge Map external]',error));
   },300);
  };
  const wake=()=>{requestReceive();void host?.wakeStructure().catch(error=>console.warn('[Knowledge Map structure]',error));void host?.resumePublication();scheduleEasy();};
  const requestReceive=()=>{
   if(!host?.canReceive()||!graph())return;
   const selected=host.state().selected;
   if(receiverVault!==selected.vault){void receiver?.close();receiver=null;}
   if(!receiver){receiverVault=selected.vault;receiver=startObsidianLayoutReceiver({vault:this.app.vault,logicalVault:selected.vault,
    ...(selected.transport==='attempts-v1'?{attemptDirectory:'Knowledge Map Sync/attempts-v1/'+selected.vault+'/ops'}:{}),
    win:graph().view.contentEl.ownerDocument.defaultView,layoutStore:host.store,
    getGraph:()=>{const g=graph();return host.canReceive()&&g?{...g,isCurrent:()=>host.canReceive()&&g.isCurrent()}:null;},
    readLocal:async()=>{await host.finishObservedStructure();const state=host.state().session;
     // The legacy empty receipt only initializes private settings. Until a
     // scoped choice is accepted it cannot replace protected local geometry.
     const scoped=host.scopeState();return scoped&&!scoped.accepted?{...state,accepted:null}:state;},receive:options=>host.receive(options),report:result=>{this.syncReceiveStatus=result;},
   });}else receiver.request('host-ready');
  };
  const readSource=async()=>await this.loadData()??{};
  const scopeBuilds=new Set();
  const scopeSupport={fresh:initialData==null&&!hadConnection&&!hadAuthorization,
   cancel(){for(const c of scopeBuilds)c.abort();scopeBuilds.clear();},
   prepareScope:async (contract,{knownFiles=[]}={})=>{
    const base=validateGraphSettings(this.savedData??await readSource()),config=applySharedScope(base.pipeline.config,contract),win=easyWin(),controller=new (win.AbortController??globalThis.AbortController)();
    const shadow=Object.create(this);shadow.pipelineSettings={...base.pipeline,config};shadow.pipelineResources=this.pipelineResources??{active:0,started:0,stopped:0};
    scopeBuilds.add(controller);
    try{const payload=await buildVaultGraph(shadow,win,controller.signal,()=>{}),decoded=decodeGraphPayload(structuredClone(payload));
     const graphBasis=await createGraphBasis({files:decoded.nodes.filter(n=>n.kind==='note').map(n=>n.path),nodes:decoded.nodes,compatibility:createScopeContract(config).compatibility});
     const present=new Set(decoded.nodes.filter(n=>n.kind==='note').map(n=>n.path)),missingKnownFiles=scopeSelectFiles?scopeSelectFiles(knownFiles.map(path=>({path})),{...config,include:config.include??['**'],exclude:config.exclude??[],exclude_notes:config.exclude_notes??[],remap:config.remap??[]}).files.filter(f=>!present.has(f.path)).map(f=>f.path):[];
     return {payload,graphBasis,missingKnownFiles,createModel:()=>{const isolated=decodeGraphPayload(structuredClone(payload));return createLayoutModel(isolated.nodes,isolated.meta.layout_root_radius);}};
    }finally{scopeBuilds.delete(controller);}
   }
  };
  host=await createUnifiedSyncHost({app:this.app,pluginId:this.manifest.id,adapter:this.app.vault.adapter,readSource,
   saveUnjoined:async(data,{expected})=>{
    const path=this.app.vault.configDir+'/plugins/'+this.manifest.id+'/data.json',adapter=this.app.vault.adapter;
    if(typeof adapter.process!=='function')throw Error('unified-conditional-config-api');
    let matched=false;
    if(!await adapter.stat(path)){
     if(Object.keys(expected).length)throw Error('unified-config-missing');
     await this.saveData(data);matched=true;
    }else await adapter.process(path,raw=>{if(canonical(JSON.parse(raw))!==canonical(expected))return raw;matched=true;return JSON.stringify(data);});
    if(!matched||canonical(await readSource())!==canonical(data))throw Error('unified-config-changed');
    applyCandidateData(this,data);
   },
   createStore:createLayoutStore,validateSettings:validateGraphSettings,openBackend:options=>openIndexedDbSyncStore(options),
    scopeSupport,getGraph:graph,getEpoch:()=>this.layoutEpoch??0,onData:data=>{
     // Every delivered projection used to request a receive, which re-entered
     // observe/deliver through the file it had just written. Only a real change
     // in the applied settings/layout needs to hand control back to the receiver.
     const key=canonical({settings:data.settings,pipeline:data.pipeline,layout:data.layoutOverrides?.revision??null,structure:data.layoutOverrides?.schemaVersion??null});
     if(key===appliedKey)return;appliedKey=key;applyCandidateData(this,data);requestReceive();
    },
  });
   this.syncHost=host;
   
  const onboarding=createSyncOnboarding({initialData,hadConnection,hadAuthorization,host});this.syncOnboarding=onboarding;
  if(this.app.workspace?.on)this.registerEvent(this.app.workspace.on('active-leaf-change',wake));
  this.vaultLayoutDriver={store:host.store,
   prepareGraph:({payload,epoch,isCurrent})=>host.prepareLocalGraph({epoch,isCurrent,createModel:()=>{const decoded=decodeGraphPayload(payload);return createLayoutModel(decoded.nodes,decoded.meta.layout_root_radius);}}),
   graphLoading:view=>{onboarding.hide();detachNotice(view);views.set(view,null);},
   graphReady:(view,payload,expected)=>{
    const doc=view.contentEl.ownerDocument;
    if(!documents.has(doc)){documents.add(doc);this.registerDomEvent(doc,'visibilitychange',wake);this.registerDomEvent(doc.defaultView,'focus',wake);}
    const spec={view,get hidden(){return doc.hidden||view.contentEl.getClientRects().length===0;},isCurrent:()=>views.size===1&&views.get(view)===spec&&!view.closed&&expected===this.layoutEpoch,
     createModel:()=>{const decoded=decodeGraphPayload(payload);return createLayoutModel(decoded.nodes,decoded.meta.layout_root_radius);}};
    detachNotice(view);const notice=mountObsidianSyncNotice({container:view.contentEl,graphHost:view.host,host,app:this.app,Modal,t,onboarding,onSettings:openSyncSettings,refreshGraph:()=>view.session?.refresh()});notice.adoptReview(rebuildingReviews.get(view));rebuildingReviews.delete(view);notices.set(view,notice);
    views.set(view,spec);void onboarding.show();void host.graphReady().then(()=>{requestReceive();scheduleEasy();return host.resumePublication();}).catch(error=>console.warn('[Knowledge Map unified]',error));
   },
   graphClosed:view=>{onboarding.hide();notices.get(view)?.close();notices.delete(view);closeRebuildingReview(view);views.delete(view);wake();},
   isTransportEvent:(path,oldPath,event,folder)=>[path,oldPath].filter(Boolean).every(p=>p==='Knowledge Map Sync'||p.startsWith('Knowledge Map Sync/'))||(event==='create'&&folder===true&&host.isExportEvent(path,oldPath)),
  };
  this.syncSaveUi=(key,value)=>host.saveUi(key,value);
  try{await super.onload();await settleStartup(host.effective(),STARTUP_DEADLINE_MS);
   this.registerEvent(this.app.vault.on('rename',(file,oldPath)=>{
    if((this.pipelineSettings?.config?.remap??[]).length)return;
    if(Array.isArray(file?.children)||/\.md$/i.test(file?.path??''))host.notifyPathChange(oldPath,file.path,Array.isArray(file?.children));
   }));
   // Only observed note/folder events can authorize structural evolution from an accepted basis.
   for(const event of ['modify','create','delete','rename'])this.registerEvent(this.app.vault.on(event,(file,oldPath)=>{
    const path=file?.path;if(!path||path==='Utilities/API Key.md'||path==='Knowledge Map Sync'||path.startsWith('Knowledge Map Sync/'))return;
    if(!Array.isArray(file.children)&&!/\.md$/i.test(path))return;
    // The initial vault scan replays a create event per file before layoutReady.
    // The graph is built from the vault after this scan, so per-file structure
    // bookkeeping here only adds startup work.
    if(!this.app.workspace?.layoutReady)return;
    host.notifyGraphChange({event,path,...(oldPath?{oldPath}:{}),folder:Array.isArray(file.children)});scheduleEasy();
   }));
   // Pre-join shared-folder events wake discovery/connection; post-join they also
   // drive the existing external-observe path. Coalesced by scheduleEasy.
   for(const event of ['modify','create','delete','rename'])this.registerEvent(this.app.vault.on(event,(file,oldPath)=>{
    if(![file?.path,oldPath].filter(Boolean).some(p=>p==='Knowledge Map Sync'||p.startsWith('Knowledge Map Sync/')))return;
    scheduleExternalChange({event,path:file?.path,oldPath,folder:Array.isArray(file?.children)});scheduleEasy();
   }));
   scheduleEasy();
  }
  catch(error){await host.close();throw error;}
  if(this.settingTab){const tab=this.settingTab,display=tab.display.bind(tab);tab.display=(...args)=>preserveSettingsViewport(tab.containerEl,()=>{
   this.syncSettingsPanel?.close();display(...args);
   this.syncSettingsPanel=mountObsidianEasySettings({container:tab.containerEl,app:this.app,host,Modal,t,setIcon,onCheck:async()=>{requestReceive();return receiver?receiver.check():{kind:'held',reason:'graph-unavailable'};},onExport:async()=>{
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join(''),file='Knowledge-Map-Sync-Report-'+Date.now()+'-'+nonce+'.json';
    const report={...(await host.diagnostics()),build:PROBE_BUILD,obsidian:apiVersion,mobile:Platform.isMobile,timestamp:new Date().toISOString()};
    await this.app.vault.create(file,JSON.stringify(report,null,2)+'\n');new Notice(t('sync.exported',{file}));return {kind:'exported',file};
   }});
  });if(tab.containerEl?.isConnected)tab.display();}
  this.unifiedClose=async()=>{this.settingTab?.hide?.();this.cancelScopeImpact();onboarding.close();for(const notice of notices.values())notice.close();notices.clear();for(const view of rebuildingReviews.keys())closeRebuildingReview(view);easyWin().clearTimeout(easyTimer);easyTimer=null;this.syncSettingsPanel?.close();await receiver?.close();await host.close();};
 }
 async previewScopeImpact(config){
  if(!makeScopeMembershipPreview)throw Error('scope-preview-unavailable');
  const win=this.app.workspace?.containerEl?.ownerDocument?.defaultView??globalThis;
  this.scopeImpactPreview??=makeScopeMembershipPreview(this,win);
  return summarizeScopeImpact(await this.scopeImpactPreview.preview(config));
 }
 cancelScopeImpact(){this.scopeImpactPreview?.cancel();}
 prepareScopeModal(modal){installDialogDismiss(modal,{label:t('sync.dialog.close')});}
  async saveGraphSettings(draft,{review=false,isCurrent=()=>true,expectedIntent=null}={}){
   const checked=validateGraphSettings(draft),save=()=>this.syncHost.saveSettings({settings:checked.settings,pipeline:checked.pipeline},{persistScope:review,expectedIntent});
   let result=await save();
   if(result.intentId)expectedIntent=result.intentId;
   if(result.kind==='held'&&result.intentId&&['scope-layout-blocked','scope-history-blocked','scope-view-hidden'].includes(result.reason))
    return {...result,kind:'scope-retained'};
   if(review&&result.kind==='held'&&['publication-review-required','local-layout-review-required','local-layout-draft'].includes(result.reason)&&this.syncSettingsPanel?.reviewForSave){
    if(!isCurrent())return {kind:'cancelled'};
    const reviewed=await this.syncSettingsPanel.reviewForSave({isCurrent});
    if(!isCurrent()||reviewed.kind==='cancelled')return {kind:'cancelled'};
    if(!['accepted','accepted-deferred','published','noop'].includes(reviewed.kind))throw Error(reviewed.reason||reviewed.kind);
    result=await save();
   }
   if(!['saved','saved-local','saved-deferred'].includes(result.kind))throw Error(result.reason||result.kind);
   return result;
  }
 onExternalSettingsChange(){return this.syncHost?.notifyExternalChange();}
 onunload(){void this.unifiedClose?.().catch(error=>console.warn('[Knowledge Map unified]',error));super.onunload();}
};
