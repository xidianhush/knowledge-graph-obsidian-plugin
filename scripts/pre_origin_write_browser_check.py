"""Actual built entry rejects unconfirmed first-origin writes before UI save.

Fresh headless contexts and synthetic host APIs only; not iPad persistence.
Optional frozen .local candidate enables an old-build negative control.
"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ast
import json
import sys
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
candidate = (ROOT / sys.argv[1]).resolve() if len(sys.argv) == 2 else ROOT / 'dist'
assert len(sys.argv) <= 2
assert candidate == ROOT / 'dist' or candidate.is_relative_to(ROOT / '.local')
assert (candidate / 'main.js').is_file()
tree = ast.parse((ROOT / 'scripts/sync_scope_entry_browser_check.py').read_text(encoding='utf-8'))
html = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
            and any(isinstance(t, ast.Name) and t.id == 'HTML' for t in n.targets))
original = (ROOT / 'scripts/sync-scope-entry-fixture.mjs').read_text(encoding='utf-8')
anchor = 'for(const [name,app]of Object.entries(apps)){'
assert original.count(anchor) == 1
fixture = original.split(anchor)[0] + r'''
const mode=new URLSearchParams(location.search).get('fault'),app=apps.mobile;
const key=manifest.id+':scope-pre-origin-v1',save=app.saveLocalStorage,read=app.loadLocalStorage;
let attempted=false;
app.saveLocalStorage=(k,v)=>{
 if(k!==key)return save(k,v);
 attempted=true;
 if(mode==='drop')return;
 if(mode==='write-throw')throw Error('injected-write-unavailable');
 return save(k,mode==='mismatch'?'different-origin':v);
};
app.loadLocalStorage=k=>{
 if(k===key&&attempted&&mode==='read-throw')throw Error('injected-read-unavailable');
 return read(k);
};
const p=new ActualPlugin(app,manifest);let error=null;
try{await p.onload();}catch(e){error=String(e?.message??e);}
window.result={error,attempted,dataPresent:!!await app.vault.adapter.stat(manifest.dir+'/data.json'),
 consentPresent:read(manifest.id+':easy-sync-v1')!==null,
 connectionPresent:read(manifest.id+':sync-connections-v1')!==null,
 exposedHost:!!p.syncHost};
window.ready=true;
'''


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        route = self.path.split('?', 1)[0]
        if route == '/':
            body, mime = html.encode(), 'text/html'
        elif route == '/scripts/sync-scope-entry-fixture.mjs':
            body, mime = fixture.encode(), 'text/javascript'
        elif route == '/dist/main.js':
            body, mime = (candidate / 'main.js').read_bytes(), 'text/javascript'
        elif route.startswith(('/src/', '/dist/')):
            target = (ROOT / route.lstrip('/')).resolve()
            if not target.is_relative_to(ROOT) or not target.is_file():
                self.send_error(404)
                return
            body, mime = target.read_bytes(), 'text/javascript'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


output_base = ROOT / '.local/ipad-automation'
output_base.mkdir(parents=True, exist_ok=True)
out = Path(tempfile.mkdtemp(prefix='pre-origin-browser-', dir=output_base))
server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
rows = []
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            for mode, expected in [('drop', 'scope-origin-pre-write'), ('mismatch', 'scope-origin-pre-write'),
                                   ('read-throw', 'injected-read-unavailable'), ('write-throw', 'injected-write-unavailable')]:
                context = browser.new_context()
                try:
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(f'http://127.0.0.1:{server.server_port}/?fault={mode}')
                    page.wait_for_function('window.ready===true', timeout=30000)
                    result = page.evaluate('window.result')
                    rows.append(dict(mode=mode, **result))
                    assert result == dict(error=expected, attempted=True, dataPresent=False,
                                          consentPresent=False, connectionPresent=False, exposedHost=False), result
                    assert not errors, errors
                finally:
                    context.close()
        finally:
            browser.close()
    print(json.dumps(dict(status='passed', cases=len(rows), output=str(out.relative_to(ROOT)))))
finally:
    (out / 'result.json').write_text(json.dumps(rows, indent=2), encoding='utf-8')
    server.shutdown()
