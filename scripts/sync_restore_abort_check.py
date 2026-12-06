"""A2/A3 probe for the Undo1 IDB abort. Synthetic data only; no device or cloud."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.local/test-followup/20261206-undo1-investigation'
OUT.mkdir(parents=True, exist_ok=True)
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
            self.send_response(204); self.end_headers(); return
        if route == '/idb.html':
            body, mime = b'<!doctype html><title>IDB retry probe</title>', 'text/html'
        elif route == '/':
            body, mime = HTML.encode(), 'text/html'
        else:
            path = (ROOT / route.lstrip('/')).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                self.send_error(404); return
            body, mime = path.read_bytes(), 'text/javascript'
        self.send_response(200); self.send_header('Content-Type', mime); self.end_headers(); self.wfile.write(body)

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
reports = {}
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True)
        scenarios = {
            'doubleAbort': {'name': 'doubleAbort', 'readonly': [1, 2]},
            'tripleAbort': {'name': 'tripleAbort', 'readonly': [1, 2, 3]},
            'singleAbort': {'name': 'singleAbort', 'readonly': [1]},
            'readwriteAbort': {'name': 'readwriteAbort', 'readwrite': [1]},
        }
        for key, args in scenarios.items():
            context = browser.new_context(viewport={'width': 1400, 'height': 1100})
            page = context.new_page()
            errors, logs = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: logs.append(message.type + ': ' + message.text))
            page.set_default_timeout(30000)
            page.goto(f'http://127.0.0.1:{server.server_port}/?mobile=false')
            page.wait_for_function('window.ready', timeout=30000)
            result = page.evaluate(
                "args => import('/scripts/restore-abort-fixture.mjs').then(m => m.runRestoreAbortScenario(args))", args
            )
            result['errors'] = errors
            result['consoleErrors'] = [line for line in logs if line.startswith('error:')]
            reports[key] = result
            page.evaluate('qa.close()')
            context.close()

        context = browser.new_context()
        page = context.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/idb.html')
        reports['idb'] = page.evaluate(
            "import('/scripts/idb-retry-fixture.mjs').then(m => m.runIdbRetryScenarios())"
        )
        context.close()
        browser.close()
finally:
    server.shutdown()

(OUT / 'a2a3-results.json').write_text(json.dumps(reports, indent=2), encoding='utf-8')
print(json.dumps(reports, indent=2))

double = reports['doubleAbort']
assert double['status'] == 'ready', double
assert double['resultKind'] == 'restored-local', double
assert double['acceptedBefore'] == double['acceptedAfter'], double
assert double['acceptedFingerprintBefore'] == double['acceptedFingerprintAfter'], double
assert double['localDraft'] is not None and double['layoutDraft'], double
assert [a['mode'] for a in double['aborted']] == ['readonly', 'readonly'], double

triple = reports['tripleAbort']
assert triple['status'] == 'recovery-required', triple
assert triple['recoveryReason'] == 'sync-idb-transaction-aborted', triple
assert triple['acceptedBefore'] == triple['acceptedAfter'], triple
assert triple['acceptedFingerprintBefore'] == triple['acceptedFingerprintAfter'], triple
assert triple['localDraft'] is None and triple['layoutDraft'] is None, triple
assert [a['mode'] for a in triple['aborted']] == ['readonly', 'readonly', 'readonly'], triple

single = reports['singleAbort']
assert single['status'] == 'ready', single
assert single['resultKind'] == 'restored-local', single
assert single['acceptedBefore'] == single['acceptedAfter'], single
assert single['localDraft'] is not None, single
assert single['layoutDraft'], single
assert len(single['aborted']) == 1 and single['aborted'][0]['mode'] == 'readonly', single

write = reports['readwriteAbort']
assert write['status'] == 'recovery-required', write
assert write['recoveryReason'] == 'sync-idb-create-aborted', write
assert write['acceptedBefore'] == write['acceptedAfter'], write
assert write['localDraft'] is None and write['layoutDraft'] is None, write
assert len(write['aborted']) == 1 and write['aborted'][0]['mode'] == 'readwrite', write

idb = reports['idb']
assert idb['seed'] == 'alpha', idb
assert idb['singleAbort']['error'] is None and idb['singleAbort']['value'] == 'alpha', idb
assert idb['doubleAbort']['error'] is None and idb['doubleAbort']['value'] == 'alpha', idb
assert idb['tripleAbort']['error'] == 'sync-idb-transaction-aborted', idb
assert idb['sameConnectionAfter']['value'] == 'alpha', idb
assert idb['delayedSameConnection']['error'] is None and idb['delayedSameConnection']['value'] == 'alpha', idb
assert idb['closeAndReopen']['value'] == 'alpha', idb
assert idb['reconnectOnFailure']['error'] is None and idb['reconnectOnFailure']['value'] == 'alpha', idb
assert idb['readwriteAbort']['error'] == 'sync-idb-create-aborted', idb
assert idb['readwriteNotCommitted']['value'] is None, idb
print('A2/A3 assertions passed')
