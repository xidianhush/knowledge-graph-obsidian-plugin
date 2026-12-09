// Host settings only; graph/rendering defaults remain in the deterministic pipeline.
const { PluginSettingTab, Setting, Modal: GraphScopeModal, parseYaml: graphScopeParseYaml } = require('obsidian');
const GRAPH_SETTINGS_VERSION = 1;
const GRAPH_SETTINGS_LANGUAGES = ['auto', 'zh', 'en'];
function graphSettingsDraft(saved = {}) {
  const data = structuredClone(saved);
  data.pipeline ??= {};
  data.pipeline.config ??= {};
  const config = data.pipeline.config;
  config.include ??= ['**']; config.exclude ??= []; config.exclude_notes ??= []; config.remap ??= [];
  config.preview ??= {};
  config.preview.enabled ??= true; config.preview.max_note_chars ??= 0;
  data.settings ??= {};
  data.settings.autoUpdate ??= true; data.settings.debounceMs ??= 350;
  // 0.0.13 data.json has no language field; treating it as auto keeps old data valid.
  data.settings.language ??= 'auto';
  return data;
}
function validateGraphSettings(draft) {
  const data = graphSettingsDraft(draft), cfg = data.pipeline.config;
  const relative = value => typeof value === 'string' && value.trim() &&
    !/^(?:[A-Za-z]:|\/)/.test(value) && !value.split('/').some(p => p === '..' || p === '.');
  for (const key of ['include', 'exclude', 'exclude_notes']) {
    if (!Array.isArray(cfg[key])) throw new Error(kgT('settings.validate.list', { field: key }));
    cfg[key] = cfg[key].map(value => typeof value === 'string' ? value.trim().replaceAll('\\', '/') : value);
    if (!cfg[key].every(relative)) throw new Error(kgT('settings.validate.relative', { field: key }));
  }
  if (!cfg.include.length) throw new Error(kgT('settings.validate.includeEmpty'));
  if (Array.isArray(cfg.remap)) cfg.remap = cfg.remap.map(rule => {
    if (!kgDict(rule)) return rule;
    const normalized = { ...rule };
    for (const key of ['from', 'to']) if (typeof normalized[key] === 'string') normalized[key] = normalized[key].trim().replaceAll('\\', '/');
    return normalized;
  });
  if (!Array.isArray(cfg.remap) || !cfg.remap.every(rule => kgDict(rule) && relative(rule.from) && relative(rule.to))) {
    throw new Error(kgT('settings.validate.remap'));
  }
  if (typeof data.settings.autoUpdate !== 'boolean') throw new Error(kgT('settings.validate.autoUpdate'));
  if (!Number.isInteger(data.settings.debounceMs) || data.settings.debounceMs < 100 || data.settings.debounceMs > 10000) {
    throw new Error(kgT('settings.validate.debounce'));
  }
  if (!GRAPH_SETTINGS_LANGUAGES.includes(data.settings.language)) throw new Error(kgT('settings.validate.language'));
  if (typeof cfg.preview.enabled !== 'boolean') throw new Error(kgT('settings.validate.preview'));
  if (!Number.isInteger(cfg.preview.max_note_chars) || cfg.preview.max_note_chars < 0 || cfg.preview.max_note_chars > 1000000) {
    throw new Error(kgT('settings.validate.previewBudget'));
  }
  const validated = pipelineConfig(cfg);
  // Compile globs now, before saving or reading any note.
  selectGraphFiles([], validated);
  data.settingsVersion = GRAPH_SETTINGS_VERSION;
  return data;
}
function graphScopeConfig(plugin) {
  const config = pipelineConfig({ include: ['**'], ...plugin.pipelineSettings.config });
  config.exclude.push('Utilities/API Key.md');
  return config;
}
function graphPathAllowed(plugin, path) {
  if (!path || String(path).replaceAll('\\', '/').toLowerCase() === 'utilities/api key.md') return false;
  try { return selectGraphFiles([{ path }], graphScopeConfig(plugin)).files.length > 0; } catch { return false; }
}

class KnowledgeGraphSettingsTab extends PluginSettingTab {
  hide(){this.scopeCleanup?.();this.scopeCleanup=null;this.exclusionPanel?.close();}
  display() {
    this.scopeCleanup?.();
    this.exclusionPanel?.close();
    const el = this.containerEl; el.empty(); el.addClass('kg-settings');
    let draft;
    try { draft = graphSettingsDraft(this.plugin.savedData); }
    catch (error) { el.createEl('p', { text: kgT('settings.loadFailed', { message: error.message }) }); return; }
    const config = draft.pipeline.config;
    let dirty=false,picker=false,alive=true,saving=false,serial=0,timer=null;
    const initial=JSON.stringify(draft),scopeKey=cfg=>JSON.stringify([cfg.include,cfg.exclude,cfg.exclude_notes,cfg.exclude_rules??[],cfg.remap]);
    let savedScope=scopeKey(config);
    const win=el.ownerDocument.defaultView;
    const hold=()=>this.plugin.syncHost?.setScopeEditing?.(alive&&(dirty||picker||saving));
    const impact=el.createEl('p',{attr:{'data-scope-impact':'true',role:'status','aria-live':'polite'}});
    impact.style.cssText='white-space:pre-line;overflow-wrap:anywhere;';impact.textContent=kgT('settings.scope.impactNone');
    const showImpact=async()=>{
      const token=++serial;
      if(!alive||scopeKey(config)===savedScope){impact.textContent=kgT('settings.scope.impactNone');return;}
      if(!this.plugin.previewScopeImpact)return;
      impact.textContent=kgT('settings.scope.impactLoading');
      try{
        const summary=await this.plugin.previewScopeImpact(structuredClone(config));
        if(!alive||token!==serial)return;
        impact.textContent=kgT('settings.scope.impact',{an:summary.added.note,hn:summary.hidden.note,ah:summary.added.heading,hh:summary.hidden.heading,af:summary.added.folder,hf:summary.hidden.folder})+(summary.issues.length?'\n'+kgT('settings.scope.impactIssues',{n:summary.issues.length}):'');
      }catch{if(alive&&token===serial)impact.textContent=kgT('settings.scope.impactFailed');}
    };
    const changed=()=>{dirty=JSON.stringify(draft)!==initial;hold();win.clearTimeout(timer);timer=win.setTimeout(()=>void showImpact(),250);};
    const editing=()=>changed();
    el.addEventListener('input',editing);el.addEventListener('change',editing);
    this.scopeCleanup=()=>{alive=false;serial++;win.clearTimeout(timer);this.plugin.cancelScopeImpact?.();el.removeEventListener('input',editing);el.removeEventListener('change',editing);this.plugin.syncHost?.setScopeEditing?.(false);};
    el.createEl('h2', { text: kgT('settings.title') });
    el.createEl('p', { text: kgT('settings.intro') });
    const message = el.createDiv({ cls: 'kg-settings-message', attr: { role: 'status', 'aria-live': 'polite' } });
    const errors = new Map();
    // Presentation-only groups; listeners stay on the settings root.
    const section = key => {
      const group = el.createEl('section', { cls: 'kg-settings-section', attr: { 'data-settings-section': key } });
      group.createEl('h3', { text: kgT('settings.section.' + key) });
      return group;
    };
    const general = section('general');
    // UI language lives here so the rest of the tab can be re-rendered in place.
    new Setting(general)
      .setName(kgT('settings.language.name'))
      .setDesc(kgT('settings.language.desc'))
      .addDropdown(dropdown => dropdown
        .addOption('auto', kgT('settings.language.auto'))
        .addOption('zh', kgT('settings.language.zh'))
        .addOption('en', kgT('settings.language.en'))
        .setValue(draft.settings.language)
        .onChange(value => { draft.settings.language = value; }));
    const field = (key, name, description) => new Setting(el).setName(name).setDesc(description).addTextArea(input => {
      input.inputEl.setAttribute('aria-label', name);
      input.setValue((config[key] || []).join('\n')).onChange(value => { config[key] = value.split(/\r?\n/).map(v => v.trim()).filter(Boolean); });
    });
    const scope = section('scope');
    const scopeSummary=scope.createEl('p',{attr:{'data-scope-summary':'true'}});scopeSummary.style.overflowWrap='anywhere';
    const updateScopeSummary=()=>scopeSummary.textContent=config.include.length===1&&config.include[0]==='**'?kgT('settings.scope.includeAll'):kgT('settings.scope.includeCustom',{patterns:config.include.join(', ')});updateScopeSummary();
    this.exclusionPanel=kgMountExclusionSettings(scope,{app:this.app,config,onChange:changed,onEditing:value=>{picker=value;hold();},prepareModal:modal=>this.plugin.prepareScopeModal?.(modal)});
    scope.append(impact);
    const advanced=scope.createEl('details',{attr:{'data-scope-advanced':'true'}});advanced.createEl('summary',{text:kgT('settings.scope.advanced')});
    new Setting(advanced).setName(kgT('settings.include.name')).setDesc(kgT('settings.include.desc')).addTextArea(input=>{
      input.inputEl.setAttribute('aria-label',kgT('settings.include.name'));input.setValue(config.include.join('\n')).onChange(value=>{config.include=value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);updateScopeSummary();});
    });
    new Setting(scope).setName(kgT('settings.remap.name')).setDesc(kgT('settings.remap.desc')).addTextArea(input => {
      input.inputEl.setAttribute('aria-label', kgT('settings.remap.name'));
      input.setValue(JSON.stringify(config.remap, null, 2)).onChange(value => {
        try { config.remap = JSON.parse(value || '[]'); errors.delete('remap'); }
        catch { errors.set('remap', kgT('settings.remap.invalid')); }
      });
    });
    const updates = section('updates');
    new Setting(updates).setName(kgT('settings.autoUpdate.name')).setDesc(kgT('settings.autoUpdate.desc')).addToggle(input => input.setValue(draft.settings.autoUpdate).onChange(value => { draft.settings.autoUpdate = value; }));
    const number = (name, description, value, update) => new Setting(updates).setName(name).setDesc(description).addText(input => {
      input.inputEl.type = 'number'; input.inputEl.setAttribute('aria-label', name);
      input.setValue(String(value)).onChange(value => update(value.trim() ? Number(value) : NaN));
    });
    number(kgT('settings.debounce.name'), kgT('settings.debounce.desc'), draft.settings.debounceMs, value => { draft.settings.debounceMs = value; });
    new Setting(updates).setName(kgT('settings.preview.name')).setDesc(kgT('settings.preview.desc')).addToggle(input => input.setValue(config.preview.enabled).onChange(value => { config.preview.enabled = value; }));
    number(kgT('settings.previewBudget.name'), kgT('settings.previewBudget.desc'), config.preview.max_note_chars, value => { config.preview.max_note_chars = value; });
    const validated = () => { if (errors.size) throw new Error([...errors.values()].join(kgT('settings.validate.joinSeparator'))); return validateGraphSettings(draft); };
    const report = error => { message.textContent = error.message; message.dataset.error = 'true'; };
    const apply = section('apply');
    new Setting(apply).setName(kgT('settings.apply.name')).addButton(button => button.setButtonText(kgT('settings.apply.check')).onClick(() => {
      try {
        const data = validated(), cfg = pipelineConfig(data.pipeline.config); cfg.exclude.push('Utilities/API Key.md');
        const scan = selectGraphFiles(this.app.vault.getMarkdownFiles().map(file => ({ path: file.path })), cfg);
        message.textContent = kgT('settings.apply.scanResult', { matched: scan.files.length, excluded: scan.stats.excluded }); delete message.dataset.error;
      } catch (error) { report(error); }
    })).addButton(button => button.setButtonText(kgT('settings.apply.save')).setCta().onClick(async () => {
      if(saving)return;
      const controls=[...el.querySelectorAll('input,select,textarea,button')].map(node=>[node,node.disabled]);
      saving=true;hold();for(const [node]of controls)node.disabled=true;button.setDisabled(true);
      try {
        const checked=validated();win.clearTimeout(timer);await showImpact();
        await this.plugin.saveGraphSettings(checked);
        dirty=false;savedScope=scopeKey(config);
        message.textContent = kgT('settings.apply.saved'); delete message.dataset.error;
      } catch (error) { report(error); }
      finally { saving=false;hold();for(const [node,disabled]of controls)node.disabled=disabled;button.setDisabled(false); }
    })).addButton(button => button.setButtonText(kgT('settings.apply.revert')).onClick(() => this.display()));
  }
}

function kgScopeSelectable(path){
 if(String(path).toLowerCase()==='utilities/api key.md')return false;
 try{return selectGraphFiles([{path}],pipelineConfig({include:['**']})).files.length===1;}catch{return false;}
}
function kgMountExclusionSettings(container,{app,config,onChange=()=>{},onEditing=()=>{},prepareModal=()=>{}}){
 const doc=container.ownerDocument,section=doc.createElement('section');section.dataset.exclusionSettings='true';container.append(section);
 const el=(parent,tag,text,data)=>{const node=doc.createElement(tag);if(text)node.textContent=text;if(data)for(const [k,v]of Object.entries(data))node.dataset[k]=v;parent.append(node);return node;};
 const button=(parent,text,fn,data)=>{const b=el(parent,'button',text,data);b.type='button';b.style.cssText='min-height:44px;white-space:normal;height:auto;max-width:100%;';b.addEventListener('click',fn);return b;};
 const files=()=>app.vault.getMarkdownFiles().filter(f=>kgScopeSelectable(f.path));
 const parsed=new Map();let active=null,closed=false;
 async function note(path){
  if(!kgScopeSelectable(path))throw Error('Excluded path');const file=files().find(f=>f.path===path);if(!file)throw Error('Missing note');
  if(!parsed.has(path))parsed.set(path,(async()=>{const text=await app.vault.cachedRead(file),cfg=pipelineConfig({...config,include:['**'],exclude:[],exclude_notes:[],exclude_rules:[]});
   const selected=selectGraphFiles([{path,text}],cfg).files[0];return parseGraphNote(selected,graphScopeParseYaml);
  })().catch(error=>{parsed.delete(path);throw error;}));
  return parsed.get(path);
 }
 el(section,'h3',kgT('settings.scope.title'));
 el(section,'p',kgT('settings.scope.description'));
 const list=el(section,'div',''),actions=el(section,'div','');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
 const key=rule=>JSON.stringify([rule.kind,rule.path,rule.headingPath??null,rule.occurrence??null,rule.guard??null]);
 const ruleLabel=rule=>rule.path+(rule.kind==='heading'?' › '+rule.headingPath.join(' › ')+(rule.occurrence>1?' ['+rule.occurrence+']':''):'');
 function renderList(changed=false){if(closed)return;if(changed)onChange();list.replaceChildren();
  const entries=[...config.exclude.map((value,index)=>({legacy:'exclude',value,index})),...config.exclude_notes.map((value,index)=>({legacy:'exclude_notes',value,index})),...(config.exclude_rules??[]).map((rule,index)=>({rule,index}))];
  if(!entries.length)el(list,'p',kgT('settings.scope.empty'));
  for(const entry of entries){const row=el(list,'div','',{exclusionRow:'true'});row.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0;';
   if(entry.legacy){el(row,'span',kgT(entry.legacy==='exclude'?'settings.scope.legacyPath':'settings.scope.legacyName'));
    const input=el(row,'input');input.type='text';input.value=entry.value;input.setAttribute('aria-label',kgT('settings.scope.editLegacy'));input.style.cssText='min-width:0;flex:1 1 180px;';input.addEventListener('input',()=>{config[entry.legacy][entry.index]=input.value;onChange();});
   }else{const label=el(row,'span',kgT('settings.scope.kind.'+entry.rule.kind)+': '+ruleLabel(entry.rule));label.style.cssText='overflow-wrap:anywhere;flex:1 1 180px;';
    const warning=el(row,'span');warning.style.cssText='color:var(--text-warning,#a56300);overflow-wrap:anywhere;';
    const rule=entry.rule,current=files(),present=rule.kind==='folder'?current.some(f=>f.path.startsWith(rule.path+'/')):current.some(f=>f.path===rule.path);
    if(!present)warning.textContent=kgT('settings.scope.missing');
    else if(rule.kind==='heading')void note(rule.path).then(n=>{const reason=kgHeadingExclusionTarget(n,rule).reason;if(!closed&&warning.isConnected&&reason)warning.textContent=kgT(reason==='ambiguous'?'settings.scope.ambiguous':'settings.scope.missing');},()=>{if(!closed&&warning.isConnected)warning.textContent=kgT('settings.scope.unavailable');});
   }
   if(entry.rule)button(row,kgT('settings.scope.reselect'),()=>openPicker(entry.index),{exclusionReselect:'true'});
   button(row,kgT('settings.scope.remove'),()=>{if(entry.legacy)config[entry.legacy].splice(entry.index,1);else config.exclude_rules.splice(entry.index,1);renderList(true);},{exclusionRemove:'true'});
  }
 }
 function openPicker(replaceIndex=null){if(active)return;
  class Picker extends GraphScopeModal{
   onOpen(){onEditing(true);prepareModal(this);this.alive=true;this.serial=0;this.selected=new Map();this.modalEl.style.width='min(760px, calc(100vw - 24px))';this.contentEl.style.cssText='max-height:80vh;overflow:auto;';
    el(this.contentEl,'h2',kgT('settings.scope.add'));this.query=el(this.contentEl,'input','',{exclusionQuery:'true'});this.query.type='search';this.query.placeholder=kgT('settings.scope.search');this.query.setAttribute('aria-label',kgT('settings.scope.search'));this.query.style.cssText='width:100%;min-height:44px;';
    this.status=el(this.contentEl,'p');this.status.setAttribute('role','status');this.status.setAttribute('aria-live','polite');
    this.results=el(this.contentEl,'div');this.results.style.cssText='max-height:48vh;overflow:auto;';const footer=el(this.contentEl,'div');footer.style.cssText='display:flex;gap:12px;flex-wrap:wrap;margin-top:12px;';
    button(footer,kgT('settings.scope.cancel'),()=>this.close(),{exclusionCancel:'true'});
    this.confirm=button(footer,kgT('settings.scope.addSelected'),()=>{const next=[...(config.exclude_rules??[])];if(replaceIndex!==null)next.splice(replaceIndex,1);for(const rule of this.selected.values())if(!next.some(x=>key(x)===key(rule)))next.push(rule);config.exclude_rules=next;renderList(true);this.close();},{exclusionConfirm:'true'});this.confirm.disabled=true;
    this.query.addEventListener('input',()=>{this.serial++;this.renderResults();});this.renderResults();this.query.focus();
   }
   choose(rule,b){const id=key(rule);if(this.selected.has(id))this.selected.delete(id);else this.selected.set(id,rule);b.setAttribute('aria-pressed',String(this.selected.has(id)));this.confirm.disabled=!this.selected.size;this.status.textContent=kgT('settings.scope.selected',{count:this.selected.size});}
   choice(rule,label){const b=button(this.results,label,()=>this.choose(rule,b));if(rule.kind==='heading')b.dataset.exclusionParsedHeading='true';b.style.cssText+='display:block;width:100%;text-align:left;margin:4px 0;overflow-wrap:anywhere;';b.setAttribute('aria-pressed',String(this.selected.has(key(rule))));b.setAttribute('aria-label',label);return b;}
   async showNote(path){const serial=++this.serial;this.status.textContent=kgT('settings.scope.loading');try{const n=await note(path);if(!this.alive||serial!==this.serial)return;this.results.replaceChildren();button(this.results,kgT('settings.scope.back'),()=>this.renderResults());
     for(const h of n.headings){const rule=kgHeadingExclusionRule(n,h);this.choice(rule,ruleLabel(rule));}this.status.textContent=n.headings.length?kgT('settings.scope.branch'):kgT('settings.scope.noHeadings');
    }catch{if(this.alive&&serial===this.serial)this.status.textContent=kgT('settings.scope.unavailable');}}
   async cachedHeading(path,cached,outline,b){const serial=this.serial,expected=JSON.stringify(outline.map(h=>[h.heading,h.position.start.line]));b.disabled=true;try{const n=await note(path);if(!this.alive||serial!==this.serial)return;const h=n.headings.find(h=>h.line===cached.position.start.line+1&&h.title===cached.heading);if(!h||JSON.stringify(n.headings.map(h=>[h.title,h.line-1]))!==expected){await this.showNote(path);if(this.alive)this.status.textContent=kgT('settings.scope.cacheChanged');return;}this.choose(kgHeadingExclusionRule(n,h),b);}catch{if(this.alive)this.status.textContent=kgT('settings.scope.unavailable');}finally{b.disabled=false;}}
   renderResults(){if(!this.alive)return;this.results.replaceChildren();const q=this.query.value.trim().toLowerCase(),all=files(),folders=[...new Set(all.flatMap(f=>f.path.split('/').slice(0,-1).map((_,i)=>f.path.split('/').slice(0,i+1).join('/'))))].sort();let count=0,hasCache=false;
    for(const path of folders)if(path.toLowerCase().includes(q)&&count++<100)this.choice({kind:'folder',path},kgT('settings.scope.kind.folder')+': '+path);
    for(const file of all){if(file.path.toLowerCase().includes(q)&&count++<100){this.choice({kind:'note',path:file.path},kgT('settings.scope.kind.note')+': '+file.path);button(this.results,kgT('settings.scope.headings')+' · '+file.path,()=>void this.showNote(file.path));}
     if(q){const headings=app.metadataCache?.getFileCache(file)?.headings;hasCache||=!!headings;
      for(const h of headings??[])if(h.heading.toLowerCase().includes(q)&&count++<100){const b=button(this.results,file.path+' › '+h.heading,()=>void this.cachedHeading(file.path,h,headings,b));b.style.cssText+='display:block;width:100%;text-align:left;margin:4px 0;overflow-wrap:anywhere;';}
     }
    }
    this.status.textContent=count>100?kgT('settings.scope.refine'):count?kgT('settings.scope.branch'):kgT(q&&!hasCache?'settings.scope.indexing':'settings.scope.noResults');
   }
   onClose(){onEditing(false);this.alive=false;this.serial++;this.contentEl.replaceChildren();active=null;}
  }
  active=new Picker(app);active.open();
 }
 button(actions,kgT('settings.scope.add'),()=>openPicker(),{exclusionAdd:'true'});
 const advanced=el(section,'details');el(advanced,'summary',kgT('settings.scope.pattern'));
 const pattern=el(advanced,'input');pattern.type='text';pattern.setAttribute('aria-label',kgT('settings.scope.pattern'));pattern.placeholder='Folder/**';
 button(advanced,kgT('settings.scope.addPattern'),()=>{const value=pattern.value.trim();if(!value)return;try{kgGlob(value);if(!config.exclude.includes(value))config.exclude.push(value);pattern.value='';renderList(true);}catch{pattern.setCustomValidity(kgT('settings.scope.invalidPattern'));pattern.reportValidity();}});
 pattern.addEventListener('input',()=>pattern.setCustomValidity(''));renderList();return {close(){closed=true;active?.close();}};
}
