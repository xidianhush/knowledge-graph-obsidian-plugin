"""Real modal code on synthetic DOM services. No native app or personal vault."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json,tempfile,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'.local/shared-scope-20261202/dialog-browser';BASE.mkdir(parents=True,exist_ok=True)
OUT=Path(tempfile.mkdtemp(dir=BASE))
runtime='\n'.join((ROOT/p).read_text(encoding='utf-8') for p in ['src/i18n.js','src/i18n.obsidian.js','src/i18n.receive.js','src/i18n.sync.js'])+'\nwindow.t=kgT;window.lang=kgI18nSetPreference;'
fixture=r"""
import {openHostScopeReview} from '/src/sync/obsidian-scope-review.mjs';
let closes=0,confirms=0,cancels=0,discards=0,version=0,finish=null,listener=new Set(),pending=false;
class Modal{
 constructor(){this.modalEl=document.createElement('div');this.modalEl.className='modal';this.contentEl=document.createElement('div');this.modalEl.append(this.contentEl);
  const close=this.close.bind(this);this.nativeClose=document.createElement('button');this.nativeClose.className='modal-close-button';this.nativeClose.textContent='×';this.nativeClose.onclick=close;this.modalEl.append(this.nativeClose);
  this.escape=e=>{if(e.key==='Escape')close();};
 }
 open(){document.body.append(this.modalEl);document.addEventListener('keydown',this.escape);this.onOpen();}
 close(){if(!this.modalEl.isConnected)return;closes++;this.onClose?.();document.removeEventListener('keydown',this.escape);this.modalEl.remove();}
}
const option=id=>({id,contract:{scope:{include:[id+'/**'],exclude:[]}},snapshot:{groups:{},structures:{}},graphBasis:{files:[]}});
const host={scopeState:()=>({accepted:{fingerprint:'a'},pending:pending?{id:'p'}:null}),state:()=>({externalEpoch:version,session:{}}),previewScope:async()=>({kind:'review',token:{},options:[option('remote'),option('local')]}),discardScope:()=>discards++,dismissNotice:()=>cancels++,subscribe:fn=>{listener.add(fn);return()=>listener.delete(fn);},confirmScope:async()=>{confirms++;return new Promise(r=>finish=r);}};
window.qa={async open(){return openHostScopeReview({host,app:{},Modal,t});},async twice(){await Promise.all([this.open(),this.open()]);},resolve(ok=true){pending=!ok;finish({kind:ok?'accepted':'held'});},change(){version++;for(const fn of listener)fn();},stats:()=>({closes,confirms,cancels,discards,listeners:listener.size}),reset(){pending=false;}};
window.ready=true;
"""
html='''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box}body{font:16px sans-serif;margin:0;background:#202326;color:#eee;--background-modifier-border:#666;--interactive-accent:#93aaff;--text-success:#4a6;--text-warning:#b83}
body.light{background:white;color:#222}.modal{position:fixed;inset:12px auto auto 50%;transform:translateX(-50%);padding:20px;background:inherit;border:1px solid #888;border-radius:10px;max-height:95vh;overflow:auto}button{font:inherit;max-width:100%;} .modal-close-button{position:absolute;top:0;right:0}
</style><script src="/runtime.js"></script><script type="module" src="/fixture.mjs"></script>'''
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  route=self.path.split('?',1)[0]
  if route=='/':body=html.encode();mime='text/html'
  elif route=='/runtime.js':body=runtime.encode();mime='text/javascript'
  elif route=='/fixture.mjs':body=fixture.encode();mime='text/javascript'
  else:
   p=(ROOT/route.lstrip('/')).resolve()
   if not p.is_relative_to(ROOT) or not p.is_file():self.send_error(404);return
   body=p.read_bytes();mime='text/javascript'
  self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(body)
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();checks=[]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='chrome',headless=True);page=browser.new_page(viewport={'width':1100,'height':900});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('window.ready')
  page.evaluate('lang("zh");qa.open()');assert page.locator('.modal-close-button').count()==1
  assert 'receive.resolutionReload' not in page.locator('.modal').inner_text(),'Production copy must never expose an untranslated key'
  assert page.locator('[data-scope-confirm]').is_disabled()
  page.keyboard.press('Escape');assert page.locator('.modal').count()==0;assert page.evaluate('qa.stats().confirms')==0
  checks.append('Native close and Escape cancel an unconfirmed selection without a shared write')
  page.evaluate('qa.twice()');assert page.locator('.modal').count()==1,'Concurrent entries must share one modal'
  page.locator('[data-scope-choice=local]').click();page.locator('[data-scope-confirm]').click()
  page.locator('.modal-close-button').click();assert page.locator('.modal').count()==1
  page.evaluate('qa.resolve(false)');page.wait_for_function('document.querySelector(".modal")==null')
  assert page.evaluate('qa.stats().listeners')==0
  checks.append('Close during failed commit waits and then releases listeners while pending remains')
  page.evaluate('qa.reset();qa.open()');page.locator('[data-scope-choice=remote]').click();page.evaluate('qa.change()')
  assert page.locator('[data-scope-confirm]').is_disabled()
  page.locator('[data-scope-refresh]').click();page.wait_for_function('document.querySelector("[data-scope-choice=remote]")?.getAttribute("aria-checked")==="false"')
  page.locator('[data-scope-choice=remote]').click();page.locator('[data-scope-confirm]').click();page.evaluate('qa.resolve(true)')
  page.wait_for_function('document.querySelector("[data-scope-feedback]")?.textContent.includes("此时预览窗口可以关闭")')
  assert not page.locator('[data-scope-confirm]').is_visible()
  page.locator('.modal-close-button').click();assert page.evaluate('qa.stats().listeners')==0
  checks.append('Stale selection requires reload; successful shared write offers close and no redundant retry')
  for language in ['zh','en']:
   for theme in ['dark','light']:
    page.evaluate('(v)=>{lang(v[0]);document.body.classList.toggle("light",v[1]==="light");qa.open();}',[language,theme]);page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    size=page.locator('.modal-close-button').bounding_box();assert size['width']>=44 and size['height']>=44
    page.screenshot(path=str(OUT/(language+'-'+theme+'.png')));page.locator('.modal-close-button').click()
  checks.append('Chinese/English, light/dark and narrow layouts retain one accessible 44px close target')
  assert not errors,errors;browser.close()
 result={'pass':True,'checks':checks,'scope':'Real production modal; synthetic services; no native or iPad acceptance'}
 (OUT/'verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'out':str(OUT),**result}))
finally:server.shutdown()
