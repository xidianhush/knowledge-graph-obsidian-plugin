"""Unified exclusions: real DOM with synthetic Obsidian services, no user vault."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import ast,json,tempfile,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'.local/evidence/ux-batch-20261201/exclusions-browser';BASE.mkdir(parents=True,exist_ok=True);OUT=Path(tempfile.mkdtemp(dir=BASE))
tree=ast.parse((ROOT/'scripts/settings_message_browser_check.py').read_text(encoding='utf-8'))
adapter=ast.literal_eval(next(n.value for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='adapter' for t in n.targets)))
adapter=adapter.replace('const require=()=>({PluginSettingTab:Tab,Setting:FixtureSetting});',"class FixtureModal{constructor(){this.modalEl=document.createElement('div');this.modalEl.className='modal';this.contentEl=document.createElement('div');this.modalEl.append(this.contentEl);}open(){document.body.append(this.modalEl);this.onOpen();}close(){this.onClose?.();this.modalEl.remove();}}const require=()=>({PluginSettingTab:Tab,Setting:FixtureSetting,Modal:FixtureModal,parseYaml:()=>({})});")
files=['src/i18n.js','src/i18n.obsidian.js','src/pipeline/defaults.js','src/pipeline/input.js','src/settings.js']
runtime=adapter+'\n'+'\n'.join((ROOT/p).read_text(encoding='utf-8') for p in files)+r'''
const documents=new Map([['S/A.md','# Keep\n# Hide\n## Child'],['S/B.md','# Same\n# Same'],['Other/A.md','# Other'],['S/C.md','Other\n-----\n# Keep'],['Utilities/API Key.md','DO NOT READ']]);let reads=[],staleCache=false;
const app={vault:{getMarkdownFiles:()=>[...documents.keys()].map(path=>({path})),cachedRead:async f=>{reads.push(f.path);if(f.path==='Utilities/API Key.md')throw Error('Forbidden read');return documents.get(f.path);}},metadataCache:{getFileCache:f=>f.path==='S/C.md'?{headings:[{heading:'Other',position:{start:{line:0}}},{heading:'Keep',position:{start:{line:2}}}]}:({headings:(documents.get(f.path)??'').split('\n').flatMap((line,i)=>/^#+ /.test(line)?[{heading:line.replace(/^#+ /,''),position:{start:{line:staleCache?i-1:i}}}]:[])})}};
const original={pipeline:{config:{include:['S/**'],exclude:['**/Private/**'],exclude_notes:['Legacy']}},layoutOverrides:{keep:'layout'},ui:{keep:'yes'},settings:{language:'zh'},unknown:42};
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
window.qa={reads:()=>reads,makeCacheStale(){staleCache=true;},reset(lang='zh'){staleCache=false;kgI18nSetPreference(lang);this.saves=0;this.plugin={savedData:structuredClone(original),syncHost:{setScopeEditing:v=>this.editing=v},previewScopeImpact:async()=>{this.previews=(this.previews??0)+1;return {added:{folder:0,note:0,heading:0},hidden:{folder:0,note:0,heading:2},issues:[]};},cancelScopeImpact(){},saveGraphSettings:async d=>{this.saves++;this.plugin.savedData=canonical(d);}};this.tab=new KnowledgeGraphSettingsTab(app,this.plugin);this.tab.display();},saved(){return this.plugin.savedData;}};qa.reset();window.ready=true;
'''
html='''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><style>*{box-sizing:border-box}body{font:16px sans-serif;margin:0;background:#202326;color:#eee;--text-muted:#aaa;--text-warning:#eeb864;--background-primary:#202326;--background-modifier-border:#666}#settings{max-width:850px;padding:16px;margin:auto}.setting-item{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0}button,input,textarea,select{font:inherit;max-width:100%;min-height:44px}textarea{width:100%}.modal{position:fixed;inset:12px auto auto 50%;transform:translateX(-50%);padding:16px;background:#30343a;border:1px solid #888;z-index:10;max-height:92vh;overflow:auto}button[aria-pressed=true]{outline:2px solid #8bf}details{margin:12px 0}</style><div id="settings"></div><script src="/runtime.js"></script>'''
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  body=(ROOT/'styles.css').read_bytes() if self.path=='/styles.css' else (runtime if self.path=='/runtime.js' else html).encode();self.send_response(200);self.send_header('Content-Type','text/css' if self.path=='/styles.css' else 'text/javascript' if self.path=='/runtime.js' else 'text/html');self.end_headers();self.wfile.write(body)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();checks=[]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='chrome',headless=True);page=browser.new_page(viewport={'width':1100,'height':960});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('window.ready')
  assert page.locator('[data-exclusion-add]').count()==1,'Unified add/search entry exists'
  assert page.evaluate('qa.saves')==0
  page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('Hide');page.get_by_role('button',name='S/A.md › Hide',exact=True).click();page.locator('[data-exclusion-cancel]').click();assert page.evaluate('qa.saved().pipeline.config.exclude_rules??null') is None
  checks.append('Search and cancel do not save or change the current scope')
  page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('Hide');page.get_by_role('button',name='S/A.md › Hide',exact=True).click();page.locator('[data-exclusion-confirm]').click();assert page.evaluate('qa.saves')==0
  assert page.locator('[data-exclusion-row]').count()==3
  page.get_by_role('button',name='保存并应用',exact=True).click();page.wait_for_function('qa.saves===1');assert page.evaluate('qa.saved().pipeline.config.exclude_rules[0].headingPath')==['Hide'];assert page.evaluate('qa.saved().pipeline.config.include')==['S/**'];assert page.evaluate('qa.saved().unknown')==42
  checks.append('Selected heading is staged and explicit save retains old include, legacy rules and unknown fields')
  page.evaluate('qa.tab.display()');page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('Hide');page.get_by_role('button',name='S/A.md › Hide',exact=True).click();page.locator('[data-exclusion-confirm]').click();page.get_by_role('button',name='保存并应用',exact=True).click();page.wait_for_function('qa.saves===2')
  assert len(page.evaluate('qa.saved().pipeline.config.exclude_rules'))==1,'Reopening canonical persisted rules still deduplicates the same semantic rule'
  checks.append('Canonical key order after save/reopen does not create duplicate exclusion rules')
  page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('S/B.md');page.get_by_role('button',name='笔记: S/B.md',exact=True).click();page.locator('[data-exclusion-confirm]').click()
  page.get_by_role('button',name='保存并应用',exact=True).click();page.wait_for_function('qa.saves===3')
  assert len(page.evaluate('qa.saved().pipeline.config.exclude_rules'))==2,'Adding a rule retains the previous typed rule'
  assert page.evaluate('qa.saved().pipeline.config.exclude_rules[0].headingPath')==['Hide']
  checks.append('Adding another exclusion preserves the existing typed heading rule')
  page.evaluate('qa.reset("zh");qa.makeCacheStale()');page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('Hide');page.get_by_role('button',name='S/A.md › Hide',exact=True).click()
  assert page.locator('[data-exclusion-confirm]').is_disabled(),'Stale cache cannot select a different heading at the old line'
  page.locator('[data-exclusion-cancel]').click();assert page.evaluate('qa.saves')==0
  checks.append('Stale cached heading cannot retarget the exclusion to the preceding section')
  page.evaluate('qa.reset("zh")');page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('Keep');page.get_by_role('button',name='S/C.md › Keep',exact=True).click()
  assert page.locator('[data-exclusion-parsed-heading]').count()==1,'Mixed heading syntax offers verified parser candidates rather than blocking the note'
  page.get_by_role('button',name='S/C.md › Keep',exact=True).click();page.locator('[data-exclusion-confirm]').click();page.get_by_role('button',name='保存并应用',exact=True).click();page.wait_for_function('qa.saves===1');assert page.evaluate('qa.saved().pipeline.config.exclude_rules[0].headingPath')==['Keep']
  checks.append('Mixed cache/parser heading syntax falls back to verified headings without automatic retargeting')
  page.evaluate('qa.reset("zh")');page.locator('[data-exclusion-remove]').first.click();page.get_by_role('button',name='撤销未保存修改',exact=True).click();assert page.locator('[data-exclusion-row]').count()==2;assert page.evaluate('qa.saves')==0
  checks.append('Discard restores legacy exclusions without saving')
  page.locator('[data-exclusion-add]').click();page.locator('[data-exclusion-query]').fill('S');page.get_by_role('button',name='文件夹: S',exact=True).click();page.locator('[data-exclusion-confirm]').click();page.get_by_role('button',name='保存并应用',exact=True).click();page.wait_for_function('qa.saves===1');assert page.evaluate('qa.saved().pipeline.config.exclude_rules[0]')=={'kind':'folder','path':'S'}
  assert 'S/**' in page.locator('[data-scope-summary]').inner_text()
  checks.append('Folder selection creates a literal subtree rule and keeps custom include scope visible')
  page.evaluate('qa.reset("zh")');page.locator('[data-exclusion-add]').click()
  assert page.evaluate('qa.editing') is True,'An open range picker defers remote settings projection'
  page.locator('[data-exclusion-query]').fill('Hide');page.get_by_role('button',name='S/A.md › Hide',exact=True).click();page.locator('[data-exclusion-confirm]').click()
  page.wait_for_function('document.querySelector("[data-scope-impact]")?.textContent.includes("2")')
  assert page.evaluate('qa.saves')==0,'Impact preview must not persist draft settings'
  assert page.evaluate('qa.editing') is True
  page.get_by_role('button',name='保存并应用',exact=True).click();page.wait_for_function('qa.saves===1')
  assert page.evaluate('qa.editing') is False,'Successful save releases editing hold'
  checks.append('Draft-only impact summary and picker editing hold preserve explicit save semantics')
  assert 'Utilities/API Key.md' not in page.evaluate('qa.reads()')
  for lang in ['zh','en']:
   page.evaluate('qa.reset',lang);page.set_viewport_size({'width':390,'height':844});page.locator('[data-exclusion-add]').click();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(OUT/(lang+'-picker.png')));page.locator('[data-exclusion-cancel]').click()
  checks.append('Chinese/English picker fits narrow viewport; forbidden note was never read');assert not errors,errors;browser.close()
 result={'pass':True,'checks':checks,'scope':'Owned Chrome DOM; synthetic app, cache and file reads; not native/iPad'};(OUT/'verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'out':str(OUT),**result}))
finally:server.shutdown()
