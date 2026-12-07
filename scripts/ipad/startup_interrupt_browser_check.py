"""Actual lightweight overlay and source-event beacon, synthetic DOM/IDB only."""
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import ast,json,threading,tempfile,sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2];candidate=(ROOT/sys.argv[1]).resolve();assert candidate.is_relative_to(ROOT/'.local')
out=Path(tempfile.mkdtemp(prefix='interrupt-browser-',dir=ROOT/'.local/ipad-automation'))
tree=ast.parse((ROOT/'scripts/sync_scope_entry_browser_check.py').read_text(encoding='utf-8'));html=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='HTML' for t in n.targets))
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
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True);page=browser.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/');page.wait_for_function('window.ready===true',timeout=60000)
  beacon=page.evaluate("async()=>{await qa.plugins.mobile.startupProbe.ready();return JSON.parse(await qa.apps.mobile.vault.adapter.read('.obsidian/plugins/knowledge-graph-smoke/startup-interrupt-beacon.json'));}")
  assert beacon['dropped']==0 and beacon['target'] in ['pre-returned','ui-returned']
  initial=next(e for e in beacon['events'] if e['name']=='initial-evidence');assert initial['fresh'] and not initial['hadData']
  event=next(e for e in beacon['events'] if e['seq']==beacon['eventSeq'])
  assert event['name']==('local-write-returned' if beacon['target']=='pre-returned' else 'data-write-returned')
  if beacon['target']=='ui-returned':assert event['ui'] and event['onboarding']=='shown'
  result=page.evaluate('async()=>{await qa.enable();return qa.plugins.mobile.syncHost.diagnostics();}')
  assert result['scope']['accepted'] and not errors and not page.evaluate('qa.faults')
  page.evaluate('()=>{for(const p of Object.values(qa.plugins))p.startupProbe.close();qa.close();}');browser.close()
 (out/'result.json').write_text(json.dumps({'status':'passed','target':beacon['target'],'actualOverlayLoaded':True,'beaconAtOriginalReturn':True,'normalEngineAdopts':True,'noPhysicalTerminationSimulated':True},indent=2),encoding='utf-8')
 print(json.dumps({'status':'passed','target':beacon['target'],'out':str(out.relative_to(ROOT))}))
finally:server.shutdown()
