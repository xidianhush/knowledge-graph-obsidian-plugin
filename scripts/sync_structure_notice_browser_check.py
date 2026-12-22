"""Production notice DOM with synthetic host states; desktop/iPad viewport, not native iPad."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
import threading,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript'}
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
checks=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  try:
   for width,height,touch in [(1360,960,False),(1194,834,True)]:
    page=browser.new_page(viewport={'width':width,'height':height},has_touch=touch)
    page.goto('http://127.0.0.1:'+str(server.server_port)+'/manifest.json')
    page.evaluate("""async()=>{
      document.body.innerHTML='<main><div id=graph></div></main>';
      const {mountObsidianSyncNotice}=await import('/src/sync/obsidian-sync-notice.mjs');
      window.state={status:'ready',attention:null,session:{initialized:true},selected:{vault:'a'}};let observer;
      const host={state:()=>state,easySyncState:()=>({phase:'active',authorization:{authorized:true,enabled:true}}),subscribe:f=>{observer=f;return()=>{};}};
      window.renderAttention=a=>{state.attention=a;observer();return new Promise(resolve=>requestAnimationFrame(()=>resolve(true)));};
      window.notice=mountObsidianSyncNotice({container:document.querySelector('main'),graphHost:document.querySelector('#graph'),host,app:{},Modal:class{},onSettings:()=>window.opened=true,t:k=>({'sync.outline.status':'Saved layout mismatch','sync.outline.steps':'Show recovery steps','sync.easy.status.updating':'Updating the graph layout…','sync.easy.status.notes':'Layout sync is waiting for compatible notes and graph structure.'}[k]??k)});
    }""")
    page.evaluate("renderAttention({kind:'updating',reason:'synthetic',action:null})")
    assert page.locator('[data-sync-notice]').is_hidden()
    for kind,tone in [('notes','warning'),('recovery','danger')]:
     page.evaluate("kind=>renderAttention({kind,reason:'synthetic',action:'check'})",kind)
     row=page.locator('[data-sync-notice]');assert row.is_visible();assert row.locator('span').first.get_attribute('data-sync-tone')==tone
     assert row.locator('button').first.is_visible()
    page.evaluate("renderAttention({kind:'notes',reason:'geometry-or-structure',action:'check'})")
    row.get_by_role('button',name='Show recovery steps').click()
    assert page.evaluate('window.opened')
    assert 'Saved layout mismatch' in row.inner_text()
    assert row.locator('span').first.get_attribute('data-sync-tone')=='warning'
    page.evaluate('renderAttention(null)');assert page.locator('[data-sync-notice]').is_hidden()
    checks.append(str(width)+'x'+str(height)+' silent transient progress / true warning / recovery / clear')
    page.close()
  finally:browser.close()
finally:server.shutdown()
print(json.dumps({'pass':True,'checks':checks}))
