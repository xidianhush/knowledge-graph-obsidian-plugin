"""Regression check for P2: a direct settings save from an empty scope must publish.

Only synthetic notes and the in-memory Obsidian adapter are used.
"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
import tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / '.local/shared-scope-followup-20261202'
BASE.mkdir(parents=True, exist_ok=True)
OUT = Path(tempfile.mkdtemp(dir=BASE))
HTML = """<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;font:16px sans-serif;background:#202326;color:#eee;--background-modifier-border:#666;--interactive-accent:#86aaff}
section{display:flex;height:660px;gap:16px}.graph{width:650px;height:640px;position:relative}
.settings{height:480px;overflow:auto;width:650px;border:1px solid #999}
.modal{position:fixed;inset:20px;background:#333;z-index:100}
#mobile-graph,#mobile-settings{display:none}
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
        if route == '/':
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
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True)
        context = browser.new_context(viewport={'width': 1400, 'height': 1100})
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(30000)
        page.goto(f'http://127.0.0.1:{server.server_port}/?mobile=false')
        page.wait_for_function('window.ready', timeout=30000)
        result = page.evaluate("""async () => {
            const pc=qa.plugins.pc,host=pc.syncHost;
            const source=pc.savedData;
            await host.resumeEasySync();await qa.settle();
            const initialDiag=await host.diagnostics();
            const initial={records:initialDiag.scope?.accepted?.records??0,accepted:!!initialDiag.scope?.accepted,status:host.state().status,groups:Object.keys(initialDiag.scope?.accepted?.snapshot?.groups??{}),structures:Object.keys(initialDiag.scope?.accepted?.snapshot?.structures??{})};
            const hide={...source.pipeline.config,exclude_rules:[
                {kind:'folder',path:'Synthetic'},
                {kind:'note',path:'Welcome.md'}
            ]};
            const hidden=await host.saveSettings({settings:source.settings,pipeline:{...source.pipeline,config:hide}});
            await qa.settle();
            const hiddenDiag=await host.diagnostics();
            const hiddenState={
                result:hidden.kind,reason:hidden.reason??null,
                records:hiddenDiag.scope?.accepted?.records??0,
                localDraft:!!hiddenDiag.scope?.localDraft,
                empty:qa.apps.pc.leaves[0]?.view?.contentEl?.dataset?.pipelineEmpty??null
            };
            const show={...pc.savedData.pipeline.config,exclude_rules:[]};
            const restored=await host.saveSettings({settings:pc.savedData.settings,pipeline:{...pc.savedData.pipeline,config:show}});
            await qa.settle();
            const state=host.state();
            const restoredDiag=await host.diagnostics();
            return {
                initial,
                hidden:hiddenState,
                restored:{
                    result:restored.kind,reason:restored.reason??null,
                    records:restoredDiag.scope?.accepted?.records??0,
                    localDraft:!!restoredDiag.scope?.localDraft,
                    layoutDraft:state.layoutDraft??null,
                    attention:state.attention??null,
                    empty:qa.apps.pc.leaves[0]?.view?.contentEl?.dataset?.pipelineEmpty??null,
                    rules:pc.savedData.pipeline.config.exclude_rules,
                    groups:Object.keys(restoredDiag.scope?.accepted?.snapshot?.groups??{}),
                    structures:Object.keys(restoredDiag.scope?.accepted?.snapshot?.structures??{})
                }
            };
        }""")
        (OUT / 'empty-restore-red.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
        print(json.dumps(result, indent=2))
        assert not errors, errors
        assert result['hidden']['result'] in ('saved', 'noop'), result
        assert result['hidden']['records'] == 2, result
        assert result['hidden']['empty'] == 'true', result
        assert result['restored']['result'] == 'saved', result
        assert result['restored']['records'] == 3, result
        assert result['restored']['localDraft'] is False, result
        assert result['restored']['layoutDraft'] is None, result
        assert result['restored']['attention'] is None, result
        assert result['restored']['empty'] is None, result
        assert result['restored']['rules'] == [], result
        assert result['restored']['groups'] == result['initial']['groups'], result
        assert result['restored']['structures'] == result['initial']['structures'], result
        context.close()
        browser.close()
finally:
    server.shutdown()
