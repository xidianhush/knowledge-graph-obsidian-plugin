"""Regression check for P2 with an existing manual layout.

The test seeds a real layout record for Synthetic/A.md, publishes it, then hides
the whole scope and restores it. The restored shared snapshot must keep the
manual geometry instead of falling back to an empty/automatic layout.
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
            const source=structuredClone(pc.savedData);
            await host.resumeEasySync();await qa.settle();
            const initialAccepted=host.state().scopeState?.accepted;
            const initial={records:initialAccepted?.recordRefs?.length??0,accepted:!!initialAccepted,status:host.state().status,groups:Object.keys(initialAccepted?.snapshot?.groups??{}),structures:Object.keys(initialAccepted?.snapshot?.structures??{})};
            const view=pc.app.workspace.getLeavesOfType('knowledge-graph-vault-view')[0]?.view;
            const model=view?.graph?.renderer?.layoutModel;
            const key='["note","Synthetic/A.md",""]';
            const record=model?.capture?.(key,true);
            if(!record)return {error:'no-layout-capture',initial};
            record.points=record.points.map((point,index)=>index===0?{...point,x:point.x+0.05}:point);
            await pc.layoutStore.command({},'edit',key,record);
            await pc.layoutStore.settled();
            const seeded=pc.layoutStore.snapshot().groups[key];
            await qa.settle();
            const accepted=host.state().scopeState?.accepted;
            const publishedState={result:'seeded',reason:null,records:accepted?.recordRefs?.length??0,acceptedGroup:accepted?.snapshot?.groups?.[key]??null};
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
            const restoredAccepted=state.scopeState?.accepted;
            return {
                error:null,
                initial,
                published:publishedState,
                seeded,
                hidden:hiddenState,
                restored:{
                    result:restored.kind,reason:restored.reason??null,
                    records:restoredDiag.scope?.accepted?.records??0,
                    localDraft:!!restoredDiag.scope?.localDraft,
                    layoutDraft:state.layoutDraft??null,
                    attention:state.attention??null,
                    empty:qa.apps.pc.leaves[0]?.view?.contentEl?.dataset?.pipelineEmpty??null,
                    rules:pc.savedData.pipeline.config.exclude_rules,
                    groups:Object.keys(restoredAccepted?.snapshot?.groups??{}),
                    structures:Object.keys(restoredAccepted?.snapshot?.structures??{}),
                    acceptedGroup:restoredAccepted?.snapshot?.groups?.[key]??null
                }
            };
        }""")
        (OUT / 'manual-layout.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
        print(json.dumps(result, indent=2))
        assert not errors, errors
        assert result.get('error') is None, result
        assert result['published']['acceptedGroup'] is not None, result
        assert result['published']['acceptedGroup']['points'] == result['seeded']['points'], result
        assert result['hidden']['result'] in ('saved', 'noop'), result
        assert result['hidden']['localDraft'] is False, result
        assert result['hidden']['empty'] == 'true', result
        assert result['restored']['result'] == 'saved', result
        assert result['restored']['localDraft'] is False, result
        assert result['restored']['layoutDraft'] is None, result
        assert result['restored']['attention'] is None, result
        assert result['restored']['empty'] is None, result
        assert result['restored']['rules'] == [], result
        assert result['restored']['acceptedGroup'] is not None, result
        assert result['restored']['acceptedGroup']['points'] == result['seeded']['points'], result
        context.close()
        browser.close()
finally:
    server.shutdown()
