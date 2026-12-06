// Synthetic Obsidian API around the actual built CommonJS plugin and real DOM/IDB/workers.
const notices=[],faults=[];
window.addEventListener('unhandledrejection',event=>faults.push(String(event.reason?.stack??event.reason)));
for(const [name,fn]of Object.entries({
 createEl(tag,opts={}){const e=document.createElement(tag);if(opts.text)e.textContent=opts.text;if(opts.cls)e.className=opts.cls;for(const [k,v]of Object.entries(opts.attr??{}))e.setAttribute(k,v);this.append(e);return e;},
 createDiv(opts){return this.createEl('div',opts)},empty(){this.replaceChildren();},addClass(...s){this.classList.add(...s)},removeClass(...s){this.classList.remove(...s)},setText(s){this.textContent=s;}
}))Object.defineProperty(HTMLElement.prototype,name,{value:fn,configurable:true});
class Emitter{constructor(){this.events=new Map();}on(name,fn){if(!this.events.has(name))this.events.set(name,new Set());this.events.get(name).add(fn);return {owner:this,name,fn};}offref(ref){ref.owner.events.get(ref.name)?.delete(ref.fn);}emit(name,...args){for(const fn of this.events.get(name)??[])fn(...args);}}
class Scope{register(){}}
class Component{load(){}unload(){}}
class ItemView{constructor(leaf){this.app=leaf.app;this.leaf=leaf;this.containerEl=leaf.root;this.contentEl=leaf.root.createDiv({cls:'view-content'});this.contentEl.style.cssText='height:100%;position:relative;';}addAction(){return document.createElement('button')}addChild(){}removeChild(){}}
class Plugin{constructor(app,manifest){this.app=app;this.manifest=manifest;this.refs=[];this.domRefs=[];app.plugin=this;}async loadData(){const text=await this.app.vault.adapter.read(this.manifest.dir+'/data.json');return text===null?null:JSON.parse(text);}async saveData(value){const p=this.manifest.dir+'/data.json',existed=!!await this.app.vault.adapter.stat(p);await this.app.vault.adapter.write(p,JSON.stringify(value));this.app.vault.emit(existed?'modify':'create',{path:p});if(this.app.echoSettings)queueMicrotask(()=>void this.onExternalSettingsChange?.().catch(e=>faults.push(e.stack)));}registerEvent(ref){this.refs.push(ref)}registerDomEvent(el,event,fn){el.addEventListener(event,fn);this.domRefs.push(()=>el.removeEventListener(event,fn));}registerView(type,fn){this.app.factories.set(type,fn)}addCommand(){}addRibbonIcon(){}addSettingTab(tab){this.app.tab=tab}}
class Tab{constructor(app,plugin){this.app=app;this.plugin=plugin;this.containerEl=app.settings;}}
class Setting{constructor(el){this.el=el.createDiv({cls:'setting-item'});this.el.getBoundingClientRect();this.info=this.el.createDiv();this.control=this.el.createDiv();}setName(t){this.info.createEl('b',{text:t});return this}setDesc(t){this.info.createEl('p',{text:t});return this}input(tag,fn){const e=this.control.createEl(tag),api={inputEl:e,setValue(v){if(e.type==='checkbox')e.checked=v;else e.value=v;return this},onChange(cb){e.addEventListener('input',()=>cb(e.type==='checkbox'?e.checked:e.value));return this},addOption(v,t){e.append(new Option(t,v));return this}};fn(api);return this}addDropdown(fn){return this.input('select',fn)}addTextArea(fn){return this.input('textarea',fn)}addText(fn){return this.input('input',fn)}addToggle(fn){return this.input('input',a=>{a.inputEl.type='checkbox';fn(a)})}addButton(fn){const e=this.control.createEl('button');fn({setButtonText(t){e.textContent=t;return this},setCta(){return this},setDisabled(v){e.disabled=v;return this},onClick(cb){e.addEventListener('click',cb);return this}});return this}}
class Modal{constructor(){this.modalEl=document.createElement('div');this.modalEl.className='modal';this.contentEl=this.modalEl.createDiv();}open(){document.body.append(this.modalEl);this.onOpen?.();}close(){if(!this.modalEl.isConnected)return;this.onClose?.();this.modalEl.remove();}}
const mobileMode=new URLSearchParams(location.search).get('mobile')!=='false',Platform={isMobile:mobileMode,isMobileApp:mobileMode,isIosApp:mobileMode},api={Plugin,ItemView,Notice:class{constructor(t){notices.push(String(t));}},PluginSettingTab:Tab,Setting,Modal,Scope,Component,Platform,apiVersion:'1.15.1',parseYaml:()=>({}),MarkdownRenderer:{render:async()=>{}},addIcon(){},moment:{locale:()=> 'en'}};
window.require=()=>api;
const bundle=await (await fetch('/dist/main.js')).text(),module={exports:{}};
new Function('module','exports','require',bundle)(module,module.exports,()=>api);const ActualPlugin=module.exports;
const sharedFiles=new Map(),sharedFolders=new Set(),initialNotes=[['Synthetic/A.md','# Main\n## Basics\nText\n## Practice\n'],['Synthetic/B.md','# First\nBody\n# Second\n'],['Welcome.md','Welcome']];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(fn){for(let n=0;n<400;n++){if(fn())return;await wait(10);}throw Error('fixture-timeout');}
function makeApp(name,{echoSettings=false}={}){
 const app={name,echoSettings,scope:new Scope(),factories:new Map(),leaves:[],local:new Map(),settings:document.querySelector('#'+name+'-settings')};
 app.loadLocalStorage=k=>JSON.parse(localStorage.getItem(name+':'+k)??'null');app.saveLocalStorage=(k,v)=>localStorage.setItem(name+':'+k,JSON.stringify(v));
 const vault=app.vault=new Emitter(),localFiles=new Map(initialNotes.map(([p,t])=>[p,new TextEncoder().encode(t).buffer])),localFolders=new Set(['Synthetic','.obsidian','.obsidian/plugins','.obsidian/plugins/knowledge-graph-smoke']);
 const pick=p=>p==='Knowledge Map Sync'||p.startsWith('Knowledge Map Sync/')?[sharedFiles,sharedFolders]:[localFiles,localFolders];
 vault.configDir='.obsidian';vault.getName=()=>name;vault.getMarkdownFiles=()=>[...localFiles.keys()].filter(p=>p.endsWith('.md')).map(path=>({path,extension:'md'}));vault.cachedRead=async f=>new TextDecoder().decode(localFiles.get(f.path));vault.read=vault.cachedRead;vault.getAbstractFileByPath=p=>{const [f,d]=pick(p);return f.has(p)?{path:p,extension:p.split('.').at(-1)}:d.has(p)?{path:p,children:[]}:null;};
 vault.adapter={async stat(p){const [f,d]=pick(p);return f.has(p)?{type:'file',size:f.get(p).byteLength}:d.has(p)?{type:'folder',size:0}:null;},async list(p){const [f,d]=pick(p),child=n=>n.startsWith(p+'/')&&!n.slice(p.length+1).includes('/');return {files:[...f.keys()].filter(child),folders:[...d].filter(child)};},async readBinary(p){return pick(p)[0].get(p)?.slice(0);},async read(p){const bytes=pick(p)[0].get(p);return bytes?new TextDecoder().decode(bytes):null;},async mkdir(p){pick(p)[1].add(p);vault.emit('create',{path:p,children:[]});},async writeBinary(p,b){pick(p)[0].set(p,b.slice(0));vault.emit('create',{path:p});},async write(p,s){pick(p)[0].set(p,new TextEncoder().encode(s).buffer);},async process(p,fn){const raw=await this.read(p),next=fn(raw);await this.write(p,next);if(app.echoSettings)queueMicrotask(()=>void app.plugin.onExternalSettingsChange?.().catch(e=>faults.push(e.stack)));}};
 vault.create=async(p,s)=>{await vault.adapter.write(p,s);vault.emit('create',{path:p});return {path:p};};vault.createFolder=vault.adapter.mkdir;
 app.metadataCache={getFileCache:()=>null,getFirstLinkpathDest:(p)=>vault.getAbstractFileByPath(p.endsWith('.md')?p:p+'.md')};
 const workspace=app.workspace=new Emitter();workspace.containerEl=document.body;workspace.getLeavesOfType=type=>app.leaves.filter(l=>l.type===type);
 workspace.getLeaf=()=>{const leaf={app,root:document.querySelector('#'+name+'-graph'),async setViewState({type}){this.type=type;if(!this.view){this.view=app.factories.get(type)(this);await this.view.onOpen();}workspace.activeLeaf=this;}};app.leaves.push(leaf);return leaf;};workspace.revealLeaf=async l=>workspace.activeLeaf=l;workspace.detachLeavesOfType=type=>{for(const l of workspace.getLeavesOfType(type))void l.view.onClose();};workspace.openLinkText=async()=>{};
 app.setting={open(){},openTabById(){}};return app;
}
const manifest={id:'knowledge-graph-smoke',dir:'.obsidian/plugins/knowledge-graph-smoke',version:'1.0.1'};
const apps={pc:makeApp('pc'),mobile:makeApp('mobile',{echoSettings:true})},plugins={};
for(const [name,app]of Object.entries(apps)){const p=plugins[name]=new ActualPlugin(app,manifest);await p.onload();}
const pc=plugins.pc;const draft=structuredClone(pc.savedData);draft.pipeline.config.exclude_rules=[{kind:'note',path:'Synthetic/B.md'}];await pc.saveGraphSettings(draft);await pc.openGraph('vault',true);await ready(()=>apps.pc.leaves[0]?.view.contentEl.dataset.smokeReady==='true');await pc.syncHost.startEasySync();await pc.syncHost.settled();
const mobile=plugins.mobile;await mobile.openGraph('vault',true);await ready(()=>apps.mobile.leaves[0]?.view.contentEl.dataset.smokeReady==='true');await mobile.syncOnboarding.show();await mobile.syncOnboarding.dismiss();mobile.settingTab.display();
window.qa={plugins,apps,notices,faults,
 async collidePreparation(){
  const app=apps.mobile,read=app.vault.cachedRead,observed=[];let fired=false;
  const unsubscribe=mobile.syncHost.subscribe(()=>{const state=mobile.syncHost.state();observed.push({status:state.status,attention:state.attention});});
  app.vault.cachedRead=async file=>{const result=await read(file);if(!fired){fired=true;app.vault.emit('modify',{path:'Synthetic/B.md'});}return result;};
  app.vault.emit('modify',{path:'Synthetic/B.md'});
  const before=mobile.syncHost.state().scopeState.accepted;let error=null,result=null;try{result=await mobile.syncHost.resumeEasySync();}catch(e){error=e.message;}
  const immediate=mobile.syncHost.state();unsubscribe();
  app.vault.cachedRead=read;await wait(1200);await mobile.syncHost.settled();return {error,state:mobile.syncHost.state(),fired,result,immediateStatus:immediate.status,held:observed.find(s=>s.attention?.reason==='scope-prepared-changed')?.attention??immediate.attention,observed,before,after:immediate.scopeState.accepted};
 },
async concurrentScopes(){
 await plugins.pc.syncHost.resumeEasySync();await wait(1400);await plugins.pc.syncHost.settled();
 const dir='Knowledge Map Sync/scoped-v1/'+mobile.syncHost.state().selected.vault+'/ops';
 const common=(await apps.pc.vault.adapter.list(dir)).files,restore=[];
 for(const name of ['pc','mobile']){const adapter=apps[name].vault.adapter,visible=new Set(common),list=adapter.list,write=adapter.writeBinary;
  adapter.list=async path=>{const r=await list.call(adapter,path);return path===dir?{...r,files:r.files.filter(f=>visible.has(f))}:r;};
  adapter.writeBinary=async(path,bytes)=>{await write.call(adapter,path,bytes);visible.add(path);};
  restore.push(()=>{adapter.list=list;adapter.writeBinary=write;});
 }
 for(const [name,note]of [['pc','A'],['mobile','B']]){const plugin=plugins[name],draft=structuredClone(plugin.savedData);draft.pipeline.config.exclude_rules=[{kind:'note',path:'Synthetic/'+note+'.md'}];await plugin.saveGraphSettings(draft);await wait(700);await plugin.syncHost.settled();}
 const before=Object.fromEntries(Object.entries(plugins).map(([name,p])=>[name,p.syncHost.scopeState().accepted.fingerprint]));
 for(const fn of restore)fn();
 for(const p of Object.values(plugins)){await p.syncHost.resumeEasySync();await p.syncHost.receive();}
 return Object.fromEntries(Object.entries(plugins).map(([name,p])=>[name,{attention:p.syncHost.state().attention,acceptedUnchanged:before[name]===p.syncHost.scopeState().accepted.fingerprint}]));
},
async enable(){await mobile.syncHost.startEasySync();await wait(1200);await mobile.syncHost.settled();return mobile.syncHost.state();},state:()=>mobile.syncHost.state(),async settle(){await wait(1400);await mobile.syncHost.settled();},async close(){for(const p of Object.values(plugins)){p.onunload();await p.unifiedClose?.();}for(const app of Object.values(apps))for(const d of app.plugin.domRefs)d();},scroll(){return apps.mobile.settings.scrollTop;}};window.ready=true;
