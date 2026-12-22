"""Production settings, bundled entry and review modal; synthetic services, owned Chrome."""
import ast,json,threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'.local/save-review-1214';OUT.mkdir(parents=True,exist_ok=True)
def literal(file,name):
 tree=ast.parse((ROOT/file).read_text(encoding='utf-8'))
 return ast.literal_eval(next(n.value for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id==name for t in n.targets)))
adapter=literal('scripts/settings_message_browser_check.py','adapter').replace("const require=()=>({PluginSettingTab:Tab,Setting:FixtureSetting});", "const require=()=>({PluginSettingTab:Tab,Setting:FixtureSetting,Plugin:class{},ItemView:class{},Modal:FixtureModal,Notice:class{},Scope:class{},moment:{locale:()=> 'en'}});")
modal=r"""
class FixtureModal{
 constructor(){this.modalEl=document.createElement('div');this.modalEl.className='modal';this.contentEl=document.createElement('div');this.modalEl.append(this.contentEl);}
 open(){document.body.append(this.modalEl);this.key=e=>{if(e.key==='Escape')this.close()};document.addEventListener('keydown',this.key);this.onOpen();}
 close(){if(!this.modalEl.isConnected)return;this.onClose();document.removeEventListener('keydown',this.key);this.modalEl.remove();}
}
"""
files=['src/i18n.js','src/i18n.obsidian.js','src/i18n.receive.js','src/i18n.sync.js','src/pipeline/defaults.js','src/pipeline/input.js','src/settings.js']
runtime=modal+adapter+'\n'+'\n'.join((ROOT/p).read_text(encoding='utf-8') for p in files)+"\n(()=>{const module={exports:{}};\n"+(ROOT/'dist/main.js').read_text(encoding='utf-8')+"\nwindow.Candidate=module.exports;})();"
fixture=r"""
import {mountObsidianEasySettings} from '/src/sync/obsidian-easy-settings.mjs';
let intent=null,panel,tab,plugin,pending=true,mode='accepted',saves=0,confirms=0,discards=0,previewFinish,confirmFinish;
const source=()=>({settings:{language:'en'},pipeline:{config:{include:['Synthetic/**']}}});
const host={
 changedOutlinePaths:()=>['Synthetic/A.md'],
 missingLayoutGroups:()=>['Synthetic/A.md#Course/Previous/Branch'],
 receive:async()=>{
  if(mode==='missing'){
   await new Promise(r=>previewFinish=r);
   return {kind:'held',reason:'missing-group'};
  }
  if(mode==='unavailable')return {kind:'held',reason:'graph-unavailable'};
  pending=false;return {kind:'accepted'};
 },
 previewRename:async()=>({kind:'rename-review',oldPath:'Synthetic/A.md',paths:['Synthetic/B.md','Synthetic/C.md'],token:{}}),
 confirmRename:async(_,path)=>{if(path!=='Synthetic/C.md')throw Error('wrong path');confirms++;pending=false;return {kind:'accepted'};},
 scopeIntent:()=>structuredClone(intent),discardScopeIntent:async id=>{if(id!==intent?.id)throw Error('bad discard');intent=null;return {kind:'discarded'};},setScopeEditing(){},state:()=>({status:'ready',session:{initialized:true},attention:pending&&['missing','unavailable'].includes(mode)?{kind:'notes',action:'check',reason:'missing-group'}:pending&&mode==='outline'?{kind:'notes',action:'check',reason:'geometry-or-structure'}:pending&&mode==='rename'?{kind:'notes',action:'check',reason:'waiting-note'}:pending?{kind:'draftReview',action:'publish',reason:'publication-review-required'}:null}),easySyncState:()=>({phase:'active',authorization:{authorized:true,enabled:true}}),subscribe:()=>()=>{},dismissNotice(){},previewPublication:async()=>{if(mode==='preview-wait')await new Promise(r=>previewFinish=r);return {kind:'publication-review',token:{},retryRepair:mode==='retry',repair:mode==='repair'?{target:{groups:{},structures:{}},affected:['example']}:null};},discardReview(){discards++;},confirmPublication:async()=>{confirms++;if(mode==='confirm-wait')await new Promise(r=>confirmFinish=r);if(mode==='retry')return {kind:'held',reason:'scoped-input-changed'};if(mode==='held')return {kind:'held',reason:'publication-review-changed'};pending=false;return {kind:'accepted'};},saveSettings:async (value,opts)=>{saves++;if(mode==='blocked'){if(!opts.persistScope||opts.expectedIntent!==(intent?.id??null))throw Error('bad intent');intent={id:'saved',config:{include:structuredClone(value.pipeline.config.include)}};return {kind:'held',reason:'scope-layout-blocked',intentId:intent.id};}if(pending)return {kind:'held',reason:'publication-review-required'};plugin.savedData=structuredClone(value);return {kind:'saved'};}};
window.qa={open:()=>panel.openAttention(),show(next='accepted'){tab?.hide();panel?.close();mode=next;pending=true;saves=confirms=discards=0;plugin=new Candidate();plugin.savedData=source();plugin.syncHost=host;tab=new KnowledgeGraphSettingsTab({vault:{getMarkdownFiles:()=>[]}},plugin);tab.display();panel=mountObsidianEasySettings({container:tab.containerEl,app:{},host,Modal:FixtureModal,t:kgT});plugin.syncSettingsPanel=panel;},stats:()=>({saves,confirms,discards,pending,include:plugin.savedData.pipeline.config.include,busy:panel.state().busy}),hide:()=>tab.hide(),finishPreview:()=>previewFinish(),finishConfirm:()=>confirmFinish(),legacy:()=>document.querySelector('[data-easy-action=publish]').click()};qa.show();window.ready=true;
"""
html=literal('scripts/settings_message_browser_check.py','html').replace('</body>','<script type="module" src="/fixture.mjs"></script></body>').replace('</style>','.modal{position:fixed;inset:10% 10% auto;padding:20px;background:#222;color:white;z-index:10000;border:1px solid white}</style>')
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  route=self.path.split('?')[0]
  if route=='/':body=html.encode();mime='text/html'
  elif route=='/runtime.js':body=runtime.encode();mime='text/javascript'
  elif route=='/fixture.mjs':body=fixture.encode();mime='text/javascript'
  elif route=='/styles.css':body=(ROOT/'styles.css').read_bytes();mime='text/css'
  elif route.startswith('/src/'):
   path=(ROOT/route.lstrip('/')).resolve()
   if not path.is_relative_to(ROOT/'src'):self.send_error(404);return
   body=path.read_bytes();mime='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(body)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
checks=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  page=browser.new_page(viewport={'width':1194,'height':834});page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('window.ready')
  page.evaluate("qa.show('outline')")
  assert page.evaluate("qa.open().kind")=='outline-help'
  assert not page.locator('[data-easy-advanced]').evaluate('(el)=>el.open')
  help_text=page.locator('[data-outline-help]').inner_text()
  assert 'Synthetic/A.md' in help_text and 'Check shared layout' in help_text
  assert 'geometry-or-structure' not in page.locator('.kg-easy-normal').inner_text()
  assert not page.get_by_role('button',name='Review a renamed note').count()
  page.locator('[data-easy-action=check]').click()
  page.wait_for_selector('[data-outline-help]',state='detached')
  assert page.evaluate('qa.stats().saves')==0
  assert page.locator('[data-check-feedback=checked]').is_visible()
  checks.append('outline help and recheck without changing settings')
  for lang,copy in [('en','Rechecking'),('zh','重复检查')]:
   page.evaluate("lang=>{qa.show('missing');kgI18nSetPreference(lang)}",lang)
   assert 'Synthetic/A.md#Course/Previous/Branch' in page.locator('[data-outline-help]').inner_text()
   check=page.locator('[data-easy-action=check]')
   check.click()
   page.wait_for_selector('[data-check-feedback=checking]')
   assert check.is_disabled()
   page.evaluate('qa.finishPreview()')
   page.wait_for_selector('[data-check-feedback=blocked]')
   assert copy in page.locator('[data-check-feedback]').inner_text()
   assert check.is_enabled()
   assert page.evaluate('qa.stats().pending && !qa.stats().saves')
  page.evaluate("kgI18nSetPreference('en');qa.show('unavailable')")
  page.locator('[data-easy-action=check]').click()
  page.wait_for_selector('[data-check-feedback=unavailable]')
  checks.append('missing group path, checking, still blocked and graph unavailable')
  page.evaluate("qa.show('rename')")
  rename=page.get_by_role('button',name='Review a renamed note',exact=True)
  rename.click()
  assert 'Synthetic/A.md' in page.locator('.modal').inner_text()
  assert page.locator('[data-sync-confirm]').is_disabled()
  page.locator('[data-sync-cancel]').click()
  assert page.evaluate('qa.stats().confirms')==0
  rename.click()
  page.locator('.modal select').select_option('Synthetic/C.md')
  page.locator('[data-sync-confirm]').click()
  page.wait_for_function('qa.stats().confirms===1')
  assert not rename.count()
  checks.append('rename selection and cancellation')
  for mode in ['cancel','accepted','held','retry','close','preview-wait','confirm-wait']:
   page.evaluate('(mode)=>qa.show(mode)',mode)
   page.locator('textarea').first.evaluate('(el)=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true}');page.locator('textarea').first.fill('Synthetic/**\nProjects/**')
   page.get_by_role('button',name='Save and apply',exact=True).click()
   if mode=='retry':
    page.wait_for_selector('.modal')
    assert 'will be reused' in page.locator('.modal').inner_text()
   if mode=='preview-wait':
    page.evaluate('qa.hide();qa.finishPreview()');page.wait_for_function('!qa.stats().busy')
    assert page.locator('.modal').count()==0
   else:
    page.wait_for_selector('.modal')
    assert page.get_by_role('button',name='Save and apply',exact=True).is_disabled()
    if mode=='cancel':page.locator('[data-sync-cancel]').click()
    elif mode=='close':page.evaluate('qa.hide()')
    else:
     page.locator('[data-sync-confirm]').click()
     if mode=='confirm-wait':page.evaluate('qa.hide();qa.finishConfirm()')
    page.wait_for_function('!qa.stats().busy && !document.querySelector(".modal")')
   stats=page.evaluate('qa.stats()')
   assert stats['saves']==(2 if mode=='accepted' else 1),stats
   assert stats['confirms']==(1 if mode in ['accepted','held','retry','confirm-wait'] else 0),stats
   if mode=='accepted':assert stats['include']==['Synthetic/**','Projects/**'],stats
   else:assert stats['include']==['Synthetic/**'],stats
   if mode=='cancel':
    assert 'Projects/**' in page.locator('textarea').first.input_value()
    assert 'Unsaved' in page.locator('.kg-settings-draft-status').inner_text()
   if mode=='retry':
    assert 'shared record may already exist' in page.locator('[data-error=true]').first.inner_text()
   checks.append(mode)
  page.evaluate("qa.show('repair');qa.legacy()")
  page.wait_for_selector('.modal')
  assert 'affected groups (1)' in page.locator('.modal').inner_text() and 'unchanged positions' in page.locator('.modal').inner_text()
  page.locator('[data-sync-cancel]').click()
  page.wait_for_function('qa.stats().discards===1 && !qa.stats().busy')
  assert page.evaluate('qa.stats().confirms')==0
  checks.append('repair preview and cancel')
  page.evaluate('qa.show();qa.legacy()');page.wait_for_selector('.modal');page.locator('[data-sync-confirm]').click();page.wait_for_function('!document.querySelector(".modal")')
  assert page.evaluate('qa.stats().confirms')==1
  page.evaluate("qa.show('blocked')")
  area=page.locator('textarea').first
  area.evaluate('(el)=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true}')
  area.fill('Synthetic/**\nProjects/**')
  page.get_by_role('button',name='Save and apply',exact=True).click()
  page.wait_for_selector('.kg-settings-scope-intent:not([hidden])')
  assert 'no longer fits' in page.locator('.kg-settings-message').inner_text()
  assert page.locator('.modal').count()==0
  page.evaluate("qa.show('blocked')")
  assert 'Projects/**' in area.input_value()
  assert 'not been applied' in page.locator('.kg-settings-scope-intent').inner_text()
  assert not page.locator('.kg-settings-draft-status').inner_text()
  page.get_by_role('button',name='Discard changes',exact=True).click()
  page.wait_for_function("!document.querySelector('textarea').value.includes('Projects/**')")
  checks.append('durable scope UI and discard')
  assert not errors,errors
  checks.append('existing publish action')
  page.evaluate('qa.show()');page.locator('textarea').first.evaluate('(el)=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true}');page.locator('textarea').first.fill('Synthetic/**\nProjects/**');page.get_by_role('button',name='Save and apply',exact=True).click();page.wait_for_selector('.modal');page.screenshot(path=str(OUT/'review.png'));page.locator('[data-sync-cancel]').click()
  browser.close()
 (OUT/'result.json').write_text(json.dumps({'passed':checks,'scope':'Production settings + bundled save entry + review modal, synthetic host; not device acceptance'},indent=2),encoding='utf-8')
 print(json.dumps({'passed':checks,'out':str(OUT)}))
finally:server.shutdown()
