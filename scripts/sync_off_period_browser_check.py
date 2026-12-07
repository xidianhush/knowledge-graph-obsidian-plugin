"""Exercise the production bundle with real DOM, Workers, IndexedDB and locks.
Only synthetic notes and an in-memory Obsidian adapter are used.
"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
import tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / '.local/off-period-review-20261203/browser'
BASE.mkdir(parents=True, exist_ok=True)
OUT = Path(tempfile.mkdtemp(dir=BASE))
HTML = """<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;font:16px sans-serif;background:#202326;color:#eee;--background-modifier-border:#666;--interactive-accent:#86aaff}
section{display:flex;height:660px;gap:16px}.graph{width:650px;height:640px;position:relative}
.settings{height:480px;overflow:auto;overflow-anchor:none;width:650px;border:1px solid #999}
.setting-item{padding:20px;display:flex;gap:10px;justify-content:space-between;border-bottom:1px solid #555}
.setting-item>div{min-width:0;max-width:60%}input,textarea,button,select{max-width:100%;font:inherit}
p{line-height:1.6}.modal{position:fixed;inset:20px;background:#333;z-index:100}
#pc-settings{display:none}#pc-graph{height:200px}
</style><section><div class="graph" id="pc-graph"></div><div class="settings" id="pc-settings"></div></section>
<section><div class="graph" id="mobile-graph"></div><div class="settings" id="mobile-settings"></div></section>
<script type="module" src="/scripts/sync-scope-entry-fixture.mjs"></script>"""


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        route = self.path.split('?', 1)[0]
        if route == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        if route == '/idb.html':
            body, mime = b'<!doctype html><title>IndexedDB interruption checks</title>', 'text/html'
        elif route == '/':
            body, mime = HTML.encode(), 'text/html'
        else:
            path = (ROOT / route.lstrip('/')).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                self.send_error(404)
                return
            body, mime = path.read_bytes(), 'text/javascript'
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()


reports=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  for mobile_mode in [False,True]:
   context=browser.new_context(viewport={'width':1400,'height':1100})
   page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?mobile={str(mobile_mode).lower()}')
   page.wait_for_function('window.ready')
   page.evaluate("import('/scripts/sync-off-period-fixture.mjs').then(m=>m.setupOffPeriod(qa))")
   assert page.evaluate('qa.plugins.mobile.syncHost.state().attention.reason')=='local-layout-draft'
   page.locator('#mobile-settings [data-easy-action=publish]').click()
   page.get_by_role('button',name='Cancel',exact=True).click()
   assert page.evaluate('same(savedGroups,qa.plugins.mobile.syncHost.store.snapshot().groups)')
   page.evaluate('reopen()');page.evaluate("snap('reopened-before-confirm')")
   (OUT/f'projection-{mobile_mode}.json').write_text(json.dumps(page.evaluate('trace'),indent=2),encoding='utf-8')
   assert page.evaluate('same(savedGroups,qa.plugins.mobile.syncHost.store.snapshot().groups)'), 'Reopening must project the retained draft'
   page.locator('#mobile-settings [data-easy-action=publish]').click()
   page.get_by_role('button',name='Confirm',exact=True).click()
   page.evaluate('offsettle()');page.evaluate("snap('confirmed')")
   assert page.evaluate('qa.plugins.mobile.syncHost.state().attention.action')=='scope','Fresh consent must advance to range/layout review'
   assert page.evaluate('same(savedGroups,qa.plugins.mobile.syncHost.store.snapshot().groups)')
   pending_id=page.evaluate('qa.plugins.mobile.syncHost.scopeState().pending.id')
   page.locator('#mobile-settings [data-easy-action=scope]').click()
   assert page.locator('[data-scope-choice]').count()==2
   assert page.locator('[data-scope-choice][aria-checked=true]').count()==0
   assert page.locator('[data-scope-confirm]').is_disabled()
   page.locator('[data-scope-cancel]').click()
   page.evaluate('reopen()');page.evaluate("snap('reopened-paired-review')")
   assert page.evaluate('qa.plugins.mobile.syncHost.scopeState().pending.id')==pending_id
   assert page.evaluate('qa.plugins.mobile.syncHost.state().attention.action')=='scope'
   assert page.evaluate('same(savedGroups,qa.plugins.mobile.syncHost.store.snapshot().groups)')
   choice=page.evaluate('''async()=>{const h=qa.plugins.mobile.syncHost,r=await h.previewScope(),o=r.options.find(o=>same(o.snapshot.groups,savedGroups));if(!o)throw Error('saved option absent');const index=r.options.indexOf(o);h.discardScope(r.token);return index;}''')
   page.locator('#mobile-settings [data-easy-action=scope]').click()
   page.locator('[data-scope-choice]').nth(choice).click()
   page.locator('[data-scope-confirm]').click()
   page.locator('.modal').get_by_role('button',name='Close preview',exact=True).wait_for()
   page.locator('.modal').get_by_role('button',name='Close preview',exact=True).click()
   page.evaluate('offsettle()')
   page.evaluate('''async()=>{await qa.plugins.pc.syncHost.receive();await offsettle();snap('resolved');}''')
   assert page.evaluate('qa.plugins.mobile.syncHost.state().attention') is None
   assert page.evaluate('qa.plugins.pc.syncHost.state().attention') is None
   assert page.evaluate('same(savedGroups,qa.plugins.pc.syncHost.scopeState().accepted.snapshot.groups)')
   assert page.evaluate('qa.plugins.mobile.savedData.pipeline.config.exclude_rules')==[{'kind':'note','path':'Synthetic/B.md'}]
   page.evaluate('reopen()');page.evaluate("snap('reopened-resolved')")
   assert page.evaluate('same(savedGroups,qa.plugins.mobile.syncHost.store.snapshot().groups)')
   assert page.evaluate('qa.plugins.mobile.syncHost.state().attention') is None
   assert not errors and not page.evaluate('qa.faults'),(errors,page.evaluate('qa.faults'))
   (OUT/f'trace-{mobile_mode}.json').write_text(json.dumps(page.evaluate('trace'),indent=2),encoding='utf-8')
   page.screenshot(path=str(OUT/f'resolved-{mobile_mode}.png'),full_page=True)
   reports.append({'mobile':mobile_mode,'passed':True,'checks':['upper-left saved draft','cancel and reopen','fresh consent advances to review','pending ID and geometry preserved','explicit choice','peer convergence','resolved reopen'],'errors':errors})
   page.evaluate('''async()=>{for(const p of Object.values(qa.plugins)){p.onunload();await p.unifiedClose?.();for(const d of p.domRefs)d();}}''');context.close()
  browser.close()
 (OUT/'result.json').write_text(json.dumps(reports,indent=2),encoding='utf-8')
 print(json.dumps({'results':reports,'out':str(OUT)}),flush=True)
finally:server.shutdown();server.server_close()
