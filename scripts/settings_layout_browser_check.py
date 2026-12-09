"""Owned Chrome, ephemeral port and synthetic vault only; never attaches to Obsidian/iPad."""
import ast,json,tempfile,threading,urllib.request,urllib.error
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'.local/release-1.0.3';BASE.mkdir(parents=True,exist_ok=True)
OUT=Path(tempfile.mkdtemp(prefix='layout-',dir=BASE))
tree=ast.parse((ROOT/'scripts/settings_message_browser_check.py').read_text(encoding='utf-8'))
adapter=ast.literal_eval(next(n.value for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='adapter' for t in n.targets)))
adapter=adapter.replace("this.info=this.el.createDiv();this.control=this.el.createDiv();","this.info=this.el.createDiv({cls:'setting-item-info'});this.control=this.el.createDiv({cls:'setting-item-control'});")
runtime=adapter+'\n'+'\n'.join((ROOT/p).read_text(encoding='utf-8') for p in ['src/i18n.js','src/i18n.obsidian.js','src/i18n.receive.js','src/i18n.sync.js','src/pipeline/defaults.js','src/pipeline/input.js','src/settings.js'])+"""
window.KnowledgeGraphSettingsTab=KnowledgeGraphSettingsTab;window.validateGraphSettings=validateGraphSettings;
window.kgT=kgT;window.kgI18nSetPreference=kgI18nSetPreference;
"""
fixture=r"""
import {createUnifiedSyncHost} from '/src/sync/obsidian-unified-host.mjs';
import {mountObsidianEasySettings} from '/src/sync/obsidian-easy-settings.mjs';
import {openIndexedDbSyncStore} from '/src/sync/indexeddb-store-prototype.mjs';
import {createLayoutStore} from '/dist/graph-core.mjs';
const files=new Map(),folders=new Set(),local=new Map();
const adapter={async stat(p){return files.has(p)?{type:'file',size:files.get(p).byteLength}:folders.has(p)?{type:'folder',size:0}:null;},async list(p){const child=n=>n.startsWith(p+'/')&&!n.slice(p.length+1).includes('/');return {files:[...files.keys()].filter(child),folders:[...folders].filter(child)};},async readBinary(p){return files.get(p);},async mkdir(p){folders.add(p);},async writeBinary(p,b){files.set(p,b.slice(0));}};
class Modal {constructor(){this.modalEl=document.createElement('div');this.contentEl=this.modalEl.createDiv();}open(){document.body.append(this.modalEl);this.onOpen?.();}close(){this.onClose?.();this.modalEl.remove();}}
let source={settings:{language:'en'},pipeline:{config:{include:['Synthetic/**']}},unknown:{keep:42}};
const app={loadLocalStorage:k=>local.get(k)??null,saveLocalStorage:(k,v)=>local.set(k,v),vault:{getMarkdownFiles:()=>[{path:'Synthetic/A.md'}]}};
const host=await createUnifiedSyncHost({app,pluginId:'kg-patch-layout',adapter,locks:navigator.locks,readSource:async()=>source,saveUnjoined:async v=>{source=v;},createStore:createLayoutStore,validateSettings:window.validateGraphSettings,openBackend:openIndexedDbSyncStore,getGraph:()=>null,getEpoch:()=>0});
let panel=null,tab=null;
window.qa={saves:0,held:false,show(lang){panel?.close();tab?.hide();kgI18nSetPreference(lang);const plugin={savedData:structuredClone(source),syncHost:{setScopeEditing:value=>qa.held=value},saveGraphSettings:async function(data){source=structuredClone(data);this.savedData=structuredClone(data);qa.saves++;}};tab=new KnowledgeGraphSettingsTab(app,plugin);tab.display();panel=mountObsidianEasySettings({container:tab.containerEl,app,host,Modal,t:kgT});},saved:()=>source,refresh:()=>panel.render(),shutdown:()=>host.close()};
qa.show('en');window.ready=true;
"""
html="""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><style>
*{box-sizing:border-box}body{margin:0;background:var(--background-primary);color:var(--text-normal);font:16px system-ui}
body{--background-primary:#1e1e1e;--background-secondary:#262626;--background-modifier-border:#444;--text-normal:#ddd;--text-muted:#aaa;--font-small:14px;--font-smallest:12px;--text-error:#ff7777;--interactive-accent:#8b6cef}
body.theme-light{--background-primary:#fff;--background-secondary:#f6f6f6;--background-modifier-border:#ddd;--text-normal:#222;--text-muted:#666;--text-error:#b42318}
main{padding:24px;max-width:1000px;margin:auto}.setting-item{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;border-top:1px solid var(--background-modifier-border)}
.setting-item-info{flex:1}.setting-item-control{display:flex;gap:8px;align-items:center;justify-content:flex-end}.setting-item p{font-size:14px;color:var(--text-muted)}button,input,select,textarea{font:inherit;color:inherit;background:var(--background-secondary);border:1px solid var(--background-modifier-border);border-radius:6px;padding:7px 10px}input[type=checkbox]{width:20px;height:20px}button{cursor:pointer}h2{font-size:22px}
</style><body class="theme-dark"><main><div id="settings"></div></main><script src="/runtime.js"></script><script type="module" src="/fixture.mjs"></script>"""
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  route=self.path.split('?',1)[0]
  if route=='/':data=html.encode();mime='text/html'
  elif route=='/runtime.js':data=runtime.encode();mime='text/javascript'
  elif route=='/fixture.mjs':data=fixture.encode();mime='text/javascript'
  elif route=='/styles.css':data=(ROOT/'styles.css').read_bytes();mime='text/css'
  elif route.startswith(('/src/','/dist/')):
   path=(ROOT/route.lstrip('/')).resolve()
   subtree=ROOT/('src' if route.startswith('/src/') else 'dist')
   if not path.is_relative_to(subtree) or path.suffix not in ['.js','.mjs'] or not path.is_file():self.send_error(404);return
   data=path.read_bytes();mime='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(data)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
checks=[]
try:
 # The fixture service must never expose files outside its module subtrees.
 for denied in ['/src/../package.json','/dist/../README.md']:
  try:
   urllib.request.urlopen(f'http://127.0.0.1:{server.server_port}'+denied)
  except urllib.error.HTTPError as error:assert error.code==404
  else:raise AssertionError('Fixture served a file outside module subtrees: '+denied)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  try:
   page=browser.new_page();page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('window.ready')
   for width in [390,768,1194]:
    page.set_viewport_size({'width':width,'height':900})
    for theme in ['theme-dark','theme-light']:
     for lang,headings in [('en',['General','Graph scope','Updates and previews','Apply settings','Layout sync']),('zh',['常规','建图范围','更新与预览','应用设置','布局同步'])]:
      page.evaluate('([theme,lang])=>{document.body.className=theme;qa.show(lang)}',[theme,lang])
      actual=page.locator('#settings > section').evaluate_all("sections=>sections.map(s=>s.querySelector('h3')?.textContent)")
      assert actual==headings,{'expected':headings,'actual':actual}
      assert page.locator('[data-settings-section="general"] select').count()==1
      assert page.locator('[data-settings-section="scope"] [data-exclusion-add]').count()==1
      assert page.locator('[data-settings-section="updates"] input[type=number]').count()==2
      assert page.locator('[data-settings-section="updates"] input[type=checkbox]').count()==2
      assert page.locator('[data-settings-section="apply"] button').count()==3
      assert page.locator('.kg-easy-sync [data-easy-toggle]').count()==1
      assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'overflow {width}/{lang}/{theme}'
      assert page.locator('[data-easy-toggle]').is_visible()
      before=page.locator('[data-easy-status]').inner_text();page.evaluate('qa.refresh()');assert page.locator('[data-easy-status]').inner_text()==before
      # A dropped Setting callback or scope hold after reparenting must fail here.
      number=page.locator('input[type=number]').first
      number.fill('99');assert page.evaluate('qa.held')
      saves=page.evaluate('qa.saves');check='Check scope' if lang=='en' else '检查范围'
      page.get_by_role('button',name=check,exact=True).click();assert page.locator('.kg-settings-message').get_attribute('data-error')=='true'
      number.fill('700');save='Save and apply' if lang=='en' else '保存并应用'
      page.get_by_role('button',name=save,exact=True).click();page.wait_for_function('(n)=>qa.saves===n+1',arg=saves)
      assert page.evaluate('qa.saved().settings.debounceMs===700 && qa.saved().unknown.keep===42 && !qa.held')
      number.fill('900');discard='Discard changes' if lang=='en' else '撤销未保存修改'
      page.get_by_role('button',name=discard,exact=True).click();assert number.input_value()=='700';assert page.evaluate('qa.saves')==saves+1
      page.evaluate('qa.show',lang)
      rows=page.locator('.setting-item').evaluate_all("""rows=>rows.filter(r=>!r.closest('details')&&!r.closest('[data-settings-section="apply"]')).map(r=>{const a=r.querySelector('.setting-item-info').getBoundingClientRect(),b=r.querySelector('.setting-item-control').getBoundingClientRect();return {left:a.x,right:b.x,infoBottom:a.bottom,controlTop:b.y,width:b.width}})""")
      if width==390:assert all(r['controlTop']>=r['infoBottom']-1 for r in rows),rows
      if width==1194:
       positions=[r['right'] for r in rows if r['width']>0];assert max(positions)-min(positions)<2,positions
      path=OUT/f'{width}-{theme}-{lang}.png';page.screenshot(path=str(path),full_page=True)
      checks.append(f'{width}/{theme}/{lang}: grouping, geometry, save, discard, editing hold, status refresh')
   # Obsidian 1.15 centers settings using padding derived from the full pane.
   # Capping that same padded root can consume its entire content width.
   page.set_viewport_size({'width':2082,'height':1100})
   page.evaluate('''()=>{qa.show('zh');const main=document.querySelector('main');main.style.cssText='max-width:none;padding:0;container-type:inline-size';document.querySelector('#settings').classList.add('vertical-tab-content');const style=document.createElement('style');style.textContent='.vertical-tab-content{padding:48px max(32px,calc((100cqw - 700px)/2)) 64px}';document.head.append(style)}''')
   content=page.locator('.kg-settings').evaluate("el=>{const s=getComputedStyle(el);return el.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)}")
   assert content>=640,{'nativeHostContentWidth':content}
   assert page.locator('[data-settings-section="updates"] .setting-item').first.evaluate('el=>el.getBoundingClientRect().width')>=640
   page.screenshot(path=str(OUT/'native-host-wide.png'),full_page=True)
   checks.append('Native host centering padding retains usable wide content')
   assert not errors,errors
   page.evaluate('qa.shutdown()')
  finally:browser.close()
 result={'pass':True,'checks':checks,'scope':'Owned Chrome with production settings/easy-sync modules, synthetic vault/host; not native Obsidian or iPad.'}
 (OUT/'verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'pass':True,'cases':len(checks),'out':str(OUT)}))
finally:server.shutdown()
