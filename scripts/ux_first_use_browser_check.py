"""SYNC-UX-A3 clickable sketch check: owned headless Chrome renders the real
simplified easy-sync panel in five states with real DOM clicks. Captures
zh/en, dark/light and narrow screenshots for user visual/copy confirmation.
Not Obsidian, Nutstore or iPad validation; no user browser/profile is opened.
"""
from pathlib import Path
import json,threading,base64,tempfile
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'.local/evidence/ux-batch-20261201/first-use-browser'
BASE.mkdir(parents=True,exist_ok=True)
OUT=Path(tempfile.mkdtemp(prefix='sketch-',dir=BASE))
public=['src/i18n.js','src/i18n.obsidian.js','src/pipeline/defaults.js','src/pipeline/input.js','src/settings.js','src/i18n.receive.js','src/i18n.sync.js']
runtime='const require=()=>({PluginSettingTab:class{},Setting:class{}});\n'+'\n'.join((ROOT/p).read_text(encoding='utf-8') for p in public)+'\nwindow.validateGraphSettings=validateGraphSettings;window.kgT=kgT;window.kgI18nSetPreference=kgI18nSetPreference;kgI18nSetPreference("zh");'
html='''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/styles.css"><style>
:root{color-scheme:dark;--background-modifier-border:#5b6268;--interactive-accent:#69afff;--text-muted:#9aa0a6;--text-error:#ff8080}*{box-sizing:border-box}
body{margin:0;background:#202326;color:#eee;font:16px system-ui}body.light{color-scheme:light;background:#ffffff;color:#222;--background-modifier-border:#d0d3d6;--interactive-accent:#2e7cd6;--text-muted:#666;--text-error:#c0392b}
main{max-width:820px;margin:auto;padding:24px}body.narrow main{max-width:390px}p{line-height:1.6}
button,select,input{font:inherit;color:inherit}button{background:#353b41;border:1px solid #68717b;border-radius:6px;padding:8px;cursor:pointer}body.light button{background:#f0f1f3;border-color:#c2c7cc}
button:disabled{opacity:.45;cursor:default}button[aria-pressed=true]{border-color:var(--interactive-accent)}
.kg-easy-toggle{width:18px;height:18px;accent-color:var(--interactive-accent)}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 24px;border-bottom:1px solid var(--background-modifier-border);position:sticky;top:0;background:inherit;z-index:5}
.bar .group{display:flex;gap:6px;flex-wrap:wrap}.bar span{font-size:13px;color:var(--text-muted)}
.modal button{display:inline-flex}.modal{position:fixed;inset:24px auto auto 50%;transform:translateX(-50%);max-height:calc(100vh - 48px);overflow:auto;background:#282c31;box-shadow:0 0 0 200vmax #0009;border:1px solid #69747c;border-radius:12px;padding:20px;z-index:100}body.light .modal{background:#fff;border-color:#c2c7cc}
details{margin:8px 0}summary{cursor:pointer}svg{max-width:100%}pre{font-size:12px}
</style>
<div class="bar">
 <div class="group" id="demos"></div>
 <div class="group"><button data-lang="zh">中文</button><button data-lang="en">EN</button></div>
 <div class="group"><button data-theme="dark">Dark</button><button data-theme="light">Light</button></div>
 <div class="group"><button data-width="wide">Wide</button><button data-width="narrow">Narrow</button></div>
</div>
<main><h1>Knowledge Map</h1><div id="settings"></div></main>
<script src="/runtime.js"></script><script type="module" src="/fixture.mjs"></script>
<script>
const wait=setInterval(()=>{if(!window.qaEasyReady)return;clearInterval(wait);
 const demos=document.getElementById('demos');for(const d of window.qaEasy.demos){const b=document.createElement('button');b.textContent=d.label;b.dataset.demo=d.key;b.addEventListener('click',()=>{window.qaEasy.show(d.key);mark();});demos.append(b);}
 function mark(){for(const b of demos.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.demo===window.qaEasy.current()));}
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>window.qaEasy.language(b.dataset.lang)));
 document.querySelectorAll('[data-theme]').forEach(b=>b.addEventListener('click',()=>document.body.classList.toggle('light',b.dataset.theme==='light')));
 document.querySelectorAll('[data-width]').forEach(b=>b.addEventListener('click',()=>document.body.classList.toggle('narrow',b.dataset.width==='narrow')));
 mark();window.qaControlsReady=true;},50);
</script>'''
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  route=self.path.split('?',1)[0]
  if route=='/':body=html.encode();mime='text/html'
  elif route=='/runtime.js':body=runtime.encode();mime='text/javascript'
  elif route=='/fixture.mjs':body=(ROOT/'scripts/sync-easy-settings-sketch-fixture.mjs').read_bytes();mime='text/javascript'
  elif route=='/styles.css':body=(ROOT/'styles.css').read_bytes();mime='text/css'
  elif route.startswith(('/src/','/dist/')):
   p=(ROOT/route.lstrip('/')).resolve()
   if not p.is_relative_to(ROOT) or not p.is_file():self.send_error(404);return
   body=p.read_bytes();mime='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(body)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
playwright=sync_playwright().start();browser=playwright.chromium.launch(channel='chrome',headless=True);page=browser.new_page(viewport={'width':1360,'height':960},device_scale_factor=1);page.goto(url)
session=page.context.new_cdp_session(page)
logs=[]
page.on('console',lambda m:logs.append(f'{m.type}: {m.text}'))
page.on('pageerror',lambda e:logs.append(f'pageerror: {e}'))
def call(method,params=None):return session.send(method,params or {})
def js(expr):return page.evaluate(expr)
def wait(expr,timeout=20):return page.wait_for_function(expr,timeout=timeout*1000)
checks=[]
def note(v):checks.append(v);(OUT/'progress.json').write_text(json.dumps({'checks':checks},ensure_ascii=False,indent=2),encoding='utf-8');print(v,flush=True)
def shot(name):
 js('scrollTo(0,0)');data=call('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False})['data'];(OUT/name).write_bytes(base64.b64decode(data))
expected={'idle':'idle','ready':'awaitingTransfer','active':'clean','conflict':'conflict','draft':'draftReview','damaged':'damaged'}
try:
 wait('window.qaEasyReady===true');wait('window.qaControlsReady===true')
 js('qaEasy.show("dismissed")');assert js('qaEasy.easy().authorization.enabled') is False
 assert js('!document.querySelector("[data-demo-box=dismissed] [data-sync-first-enable]").checked')
 page.locator('[data-demo-box=dismissed] [data-sync-first-dismiss]').click()
 wait('document.querySelector("[data-demo-box=dismissed] [data-sync-notice]").hidden')
 assert js('qaEasy.easy().authorization.enabled') is False
 assert js('qaEasy.hideAndReopenFirst().then(s=>s.visible)') is False
 note('First graph prompt is unchecked; Later and graph rebuild never authorize sync or repeat the prompt')
 js('qaEasy.show("first")');wait('(()=>{const b=document.querySelector("[data-demo-box=first]"),a=b.querySelector("[data-sync-notice]").getBoundingClientRect(),g=b.querySelector(".kg-smoke-host").getBoundingClientRect();return a.height>0&&g.top>=a.bottom-1})()');shot('first-use-unchecked.png');assert js('qaEasy.state().selected') is None
 assert js('qaEasy.easy().authorization.enabled') is False
 page.locator('[data-demo-box=first] [data-sync-first-enable]').check()
 wait('qaEasy.easy().authorization.enabled===true');js('qaEasy.settled()')
 assert js('qaEasy.state().session.initialized') is True
 assert js('qaEasy.firstState().progress') is True
 assert 'Knowledge Map Sync' in js('document.querySelector("[data-demo-box=first] [data-sync-notice]").textContent')
 note('Checking the graph prompt runs production one-switch setup and shows transfer guidance without manual IDs')
 for key,tone in [('active','success'),('conflict','danger'),('damaged','danger'),('draft','warning'),('idle','neutral')]:
  js('qaEasy.show('+json.dumps(key)+')');assert js('document.querySelector("[data-demo-box='+key+'] [data-easy-status]").dataset.syncTone')==tone
 note('Settings use shared success/danger/warning/neutral tones while retaining original status text')
 for theme in ['dark','light']:
  js('document.body.classList.toggle("light",'+str(theme=='light').lower()+')')
  for key in ['active','conflict','draft']:
   js('qaEasy.show('+json.dumps(key)+')')
   ratio=js("(()=>{const el=document.querySelector('[data-demo-box='+qaEasy.current()+'] [data-easy-status]');const rgb=s=>s.match(/[0-9.]+/g).slice(0,3).map(Number);const l=c=>{const v=c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};const a=l(rgb(getComputedStyle(el).color)),b=l(rgb(getComputedStyle(document.body).backgroundColor));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})()")
   assert ratio>=4.5,(theme,key,ratio)
 js('document.body.classList.remove("light")')
 note('Success/conflict/waiting text meets 4.5:1 contrast in the tested light and dark themes')
 # Each demo renders the expected status, one switch, at most one primary action, collapsed advanced.
 for key,status in expected.items():
  js(f'qaEasy.show("{key}")');js('qaEasy.settled()')
  assert js('qaEasy.status()')==status,(key,js('qaEasy.status()'))
  box=f"[data-demo-box='{key}']"
  assert js(f'document.querySelectorAll("{box} [data-easy-toggle]").length')==1
  assert js(f'document.querySelectorAll("{box} [data-easy-action]").length')<=1
  assert js(f'document.querySelector("{box} [data-easy-advanced]").open')==False
  note(f'{key} state renders status={status} with one switch, <=1 action and collapsed advanced')
 assert js('document.querySelectorAll("[data-demo-box=active] [data-sync-group]").length')==3
 note('Advanced actions are grouped by purpose')
 # Completed pending-decision UI under author button styles, including deferred acceptance.
 for kind,lang in [('accepted','zh'),('accepted-deferred','zh'),('accepted','en')]:
  js('qaEasy.language('+json.dumps(lang)+')');js('qaEasy.completionReview('+json.dumps(kind)+')')
  page.locator('.modal [data-resolution-confirm]').click()
  wait('document.querySelector(".modal [data-resolution-confirm]").hidden')
  assert ('此时预览窗口可以关闭' if lang=='zh' else 'You can close this preview now.') in js('document.querySelector("[data-resolution-feedback]").textContent')
  assert js('document.querySelector(".modal h2").textContent')==('布局决定已保存' if lang=='zh' else 'Layout decision saved')
  assert '等待核验发布' not in js('document.querySelector(".modal").textContent')
  assert page.locator('.modal [data-resolution-confirm]').is_visible() is False
  assert page.locator('.modal [data-resolution-refresh]').is_visible() is False
  assert page.locator('.modal [data-resolution-cancel]').inner_text()==('关闭预览' if lang=='zh' else 'Close preview')
  assert js('qaCompletionCalls')==1
  shot('completed-'+kind+'-'+lang+'.png')
  page.locator('.modal [data-resolution-cancel]').click();wait('!document.querySelector(".modal")')
 js('qaEasy.language("zh")')
 note('Completed pending decisions show close guidance and remove stale retry controls even under author display styles')
 # Screenshots: six states across language/theme/width for user confirmation.
 for width,cls in [(1360,''),(390,'narrow')]:
  call('Emulation.setDeviceMetricsOverride',{'width':width,'height':960,'deviceScaleFactor':1,'mobile':False})
  narrow=str(cls=='narrow').lower()
  js(f'document.body.classList.toggle("narrow",{narrow})')
  for lang in ['zh','en']:
   js(f'qaEasy.language("{lang}")')
   for theme in ['dark','light']:
    light=str(theme=='light').lower()
    js(f'document.body.classList.toggle("light",{light})')
    for key in expected:
     js(f'qaEasy.show("{key}")');js('qaEasy.settled()')
     assert js('document.documentElement.scrollWidth<=innerWidth'),(width,lang,theme,key)
     shot(f'{width}-{lang}-{theme}-{key}.png')
 note('Six states captured in zh/en, dark/light, wide/narrow without horizontal overflow')
 # Real click: the switch turns the off demo on; a primary action is clickable.
 js('qaEasy.show("idle")');js('qaEasy.language("zh")');js('document.body.classList.remove("light","narrow")')
 call('Emulation.setDeviceMetricsOverride',{'width':1360,'height':960,'deviceScaleFactor':1,'mobile':False})
 before=js('qaEasy.easy().authorization.enabled');assert before is False
 js("document.querySelector(\"[data-demo-box='idle'] [data-easy-toggle]\").click()");js('qaEasy.settled()')
 assert js('qaEasy.easy().authorization.enabled') is True
 assert js('qaEasy.status()') in ('preparing','awaitingTransfer','active','joining')
 note('Clicking the switch on the off demo authorizes and prepares without manual drag')
 js('qaEasy.show("active")');js('qaEasy.settled()')
 assert js("document.querySelector(\"[data-demo-box='active'] [data-easy-action='check']\")") is not None
 js('qaEasy.action("check")');js('qaEasy.settled()')
 note('Normal-state primary action (check shared layout) is present and clickable')
 # The production easy panel must retain the published recovery UI inside its
 # advanced section, without adding another ordinary primary action.
 js('qaEasy.show("active")')
 assert js('document.querySelector("[data-demo-box=active] [data-easy-advanced]").open') is False
 js('document.querySelector("[data-demo-box=active] [data-easy-advanced]").open=true')
 assert js('!!document.querySelector("[data-demo-box=active] [data-historical-file]")')
 assert js('document.querySelectorAll("[data-demo-box=active] [data-easy-action]").length')<=1
 note('Production one-switch panel retains historical restore inside collapsed advanced area')
 # Real off-period draft: review is reachable, cancellation preserves history,
 # and publication only happens after confirming the existing preview.
 js('qaEasy.show("draft")');js('qaEasy.language("zh")');js('qaEasy.settled()')
 before_draft=js('qaEasy.state().session.localState.layoutDraft.id')
 before_ops=js('qaEasy.state().session.accepted.operations.length')
 js('qaEasy.action("publish")');wait('!!document.querySelector(".modal [data-sync-cancel]")')
 assert js('qaEasy.state().session.accepted.operations.length')==before_ops
 page.locator('.modal [data-sync-cancel]').click();js('qaEasy.settled()')
 assert js('qaEasy.state().session.localState.layoutDraft.id')==before_draft
 assert js('qaEasy.state().session.accepted.operations.length')==before_ops
 assert js('qaEasy.status()')=='draftReview'
 note('Off-period draft exposes one review action; opening and cancelling preview preserves draft and accepted history')
 js('qaEasy.action("publish")');wait('!!document.querySelector(".modal [data-sync-confirm]")')
 page.locator('.modal [data-sync-confirm]').click()
 wait('!document.querySelector(".modal")');js('qaEasy.settled()')
 assert js('qaEasy.state().session.accepted.operations.length')==before_ops+1
 assert js('qaEasy.state().session.localState.layoutDraft') is None
 assert js('qaEasy.status()') in ('clean','written')
 note('Confirming the existing preview publishes exactly once and clears the draft review state')
 js('qaEasy.show("conflict")')
 wait('(()=>{const box=document.querySelector("[data-demo-box=conflict]"),a=box.querySelector("[data-sync-notice]").getBoundingClientRect(),b=box.querySelector(".kg-smoke-host").getBoundingClientRect();return a.height>0&&b.top>=a.bottom-1;})()')
 note('Production absolute graph positioning leaves the entire notice above the canvas')
 # Normal and advanced status share a single host classification.
 js('qaEasy.show("damaged")');assert js('qaEasy.status()')=='damaged'
 assert js('qaEasy.state().attention.action')=='recover'
 assert js('document.querySelector("[data-demo-box=damaged] [data-sync-notice] button").textContent') not in ('处理冲突','Review conflicts')
 js('qaEasy.show("conflict")');js('qaEasy.language("zh")')
 assert js('!document.querySelector("[data-demo-box=conflict] [data-sync-notice]").hidden')
 before_conflict=js('qaEasy.state().session.accepted.operations.length')
 page.locator('[data-demo-box=conflict] [data-sync-notice] button:visible').click()
 wait('!!document.querySelector(".modal [data-resolution-confirm]")')
 assert js('document.querySelector(".modal [data-resolution-confirm]").disabled')
 js('qaEasy.action("conflict")');assert js('document.querySelectorAll(".modal").length')==1
 page.locator('.modal [data-resolution-cancel]').click();js('qaEasy.settled()')
 assert js('qaEasy.state().session.accepted.operations.length')==before_conflict
 assert js('qaEasy.status()')=='conflict'
 assert js('qaEasy.teardownReview()')
 assert js('qaEasy.teardownReview("refresh")')
 note('Busy review owner teardown closes after the async operation settles')
 note('Graph notice directly opens one shared review; no default choice; cancel preserves history and notice')
 js('qaEasy.action("conflict")');wait('!!document.querySelector(".modal [data-resolution-choice]")')
 page.locator('.modal [data-resolution-choice]').first.click()
 js('qaEasy.invalidateReview()')
 assert js('document.querySelector(".modal [data-resolution-confirm]").disabled')
 assert js('!document.querySelector(".modal [data-resolution-refresh]").hidden')
 assert js('qaEasy.state().session.accepted.operations.length')==before_conflict
 page.locator('.modal [data-resolution-refresh]').click()
 wait('!document.querySelector(".modal [data-resolution-choice]").disabled')
 assert js('document.querySelector(".modal [data-resolution-confirm]").disabled')
 note('Live input changes revoke selection and require a fresh preview before confirmation')
 call('Emulation.setDeviceMetricsOverride',{'width':390,'height':960,'deviceScaleFactor':1,'mobile':True})
 assert js('document.querySelector(".modal").scrollWidth<=document.querySelector(".modal").clientWidth')
 shot('review-narrow.png')
 page.locator('.modal [data-resolution-choice]').first.click()
 page.locator('.modal [data-resolution-confirm]').click()
 wait('document.querySelector(".modal [data-resolution-confirm]").hidden')
 assert js('qaEasy.state().session.accepted.operations.length')==before_conflict+2
 assert '外部同步工具' in js('document.querySelector("[data-resolution-feedback]").textContent')
 assert js('qaEasy.status()')!='conflict'
 assert js('document.querySelector("[data-demo-box=conflict] [data-sync-notice]").hidden')
 page.locator('.modal [data-resolution-cancel]').click();wait('!document.querySelector(".modal")')
 note('Confirmation retains both originals, adds one resolution, and shows external-transfer result in the same window')
 js('qaEasy.show("active")');js('document.querySelector("[data-demo-box=active] [data-easy-advanced]").open=true')
 js('document.querySelector("[data-demo-box=active] [data-sync-group=recovery]").open=true')
 field='[data-demo-box=active] [data-sync-backup-folder]'
 page.locator(field).fill('Private test backups');page.locator(field).focus()
 js('qaEasy.rerender()')
 assert js('document.activeElement.dataset.syncBackupFolder')=='true'
 assert page.locator(field).input_value()=='Private test backups'
 assert js('document.querySelector("[data-demo-box=active] [data-sync-group=recovery]").open')
 note('Advanced status updates preserve the open group, in-progress backup input and focus')
 result={'pass':True,'out':str(OUT),'checks':checks,'states':expected,'scope':'Owned headless Chrome real DOM/buttons and IndexedDB; injected App/shared-file/Modal APIs. Not native Obsidian, Nutstore or iPad.'}
 (OUT/'verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(result,ensure_ascii=False))
except Exception as error:
 report={'pass':False,'checks':checks,'error':repr(error),'logs':logs[-40:]}
 try:report['ready']=js('({easy:window.qaEasyReady,controls:window.qaControlsReady,demos:document.getElementById("demos").innerHTML})');report['text']=js('document.body.textContent');(OUT/'failure.png').write_bytes(base64.b64decode(call('Page.captureScreenshot',{'format':'png'})['data']))
 except Exception:pass
 (OUT/'failure.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(str(OUT));raise
finally:
 try:call('Browser.close')
 except Exception:pass
 playwright.stop();server.shutdown()
