"""Isolated headless DOM/IDB smoke of the actual diagnostic overlay, no user profile."""
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import ast,json,threading,tempfile,sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
candidate=(ROOT/sys.argv[1]).resolve()
assert candidate.is_relative_to(ROOT/'.local') and candidate.is_dir()
out=Path(tempfile.mkdtemp(prefix='audit-browser-',dir=ROOT/'.local/ipad-automation'))
tree=ast.parse((ROOT/'scripts/sync_scope_entry_browser_check.py').read_text(encoding='utf-8'))
html=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='HTML' for t in n.targets))
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  p=self.path.split('?',1)[0]
  if p=='/':body=html.encode();mime='text/html'
  elif p=='/dist/main.js':body=(candidate/'main.js').read_bytes();mime='text/javascript'
  elif p.startswith(('/src/','/dist/')) or p=='/scripts/sync-scope-entry-fixture.mjs':
   f=(ROOT/p.lstrip('/')).resolve()
   if not f.is_relative_to(ROOT) or not f.is_file():self.send_error(404);return
   body=f.read_bytes();mime='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.end_headers();self.wfile.write(body)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True);page=browser.new_page(viewport={'width':1360,'height':960});page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('window.ready===true',timeout=60000)
  first=page.evaluate('''async()=>{const p=qa.plugins.mobile;await p.startupAudit.flush();const a=qa.apps.mobile.vault.adapter;return JSON.parse(await a.read('.obsidian/plugins/knowledge-graph-smoke/startup-audit-v1.json'));}''')
  assert first['boot']==1 and not first['truncated']
  assert any(e['name']=='initial-evidence' and e['fresh'] and not e['hadData'] for e in first['events'])
  assert any(e['name']=='local-write-readback' and e['key']=='pre' and e['matches'] for e in first['events'])
  result=page.evaluate('''async()=>{await qa.enable();const a=qa.apps.mobile.vault.adapter,id='a'.repeat(32),base='.obsidian/plugins/knowledge-graph-smoke/';await a.write(base+'startup-audit-request.json',JSON.stringify({version:1,id}));for(let n=0;n<60;n++){const raw=await a.read(base+'startup-engine-status-v1.json');if(raw){const r=JSON.parse(raw);if(r.id===id&&r.report.scope?.accepted)return r;}await new Promise(r=>setTimeout(r,200));}throw Error('broker-timeout');}''')
  assert result['audit']['ok'] and result['report']['scope']['accepted'] and result['report']['build']['startupAudit']['version']==1
  assert not errors and not page.evaluate('qa.faults'),errors
  page.evaluate('async()=>{for(const p of Object.values(qa.plugins))await p.startupAudit.close();qa.close();}');browser.close()
 (out/'result.json').write_text(json.dumps({'status':'passed','actualOverlayLoaded':True,'freshFirstLoadLogged':True,'preWriteReadbackMatched':True,'readOnlyBrokerAcceptedHistory':True,'errors':errors},indent=2),encoding='utf-8')
 print(json.dumps({'status':'passed','out':str(out.relative_to(ROOT))}))
finally:server.shutdown()
