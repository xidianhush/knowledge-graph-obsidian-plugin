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
BASE = ROOT / '.local/shared-scope-followup-20261202'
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
reports = []
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True)
        for mobile_mode, ancestor_scroll in [(False, False), (True, True)]:
            context = browser.new_context(viewport={'width': 1400, 'height': 1100})
            page = context.new_page()
            errors, logs = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: logs.append(message.type + ': ' + message.text))
            page.set_default_timeout(30000)
            page.goto(f'http://127.0.0.1:{server.server_port}/?mobile={str(mobile_mode).lower()}')
            page.wait_for_function('window.ready', timeout=30000)
            if ancestor_scroll:
                page.evaluate("""() => {
                    const settings = document.querySelector('#mobile-settings');
                    const pane = document.createElement('div');
                    pane.style.cssText = 'height:480px;overflow:auto;overflow-anchor:none;width:650px';
                    settings.before(pane); pane.append(settings);
                    settings.style.cssText = 'height:auto;overflow:visible;width:650px';
                }""")
            scroller = '#mobile-settings' if not ancestor_scroll else '#mobile-settings >> xpath=..'
            scroll = lambda: page.locator(scroller).evaluate('(el) => el.scrollTop')
            toggle = '#mobile-settings [data-easy-toggle]'
            page.locator(toggle).scroll_into_view_if_needed()
            before = scroll()
            assert before > 500, 'The test must actually scroll far down the settings page'
            page.locator(toggle).check()
            page.evaluate('qa.settle()')
            enabled_scroll = scroll()
            state = page.evaluate('qa.state()')
            assert abs(enabled_scroll - before) < 8, 'Enabling sync must preserve the settings viewport'
            assert state['status'] == 'ready'
            assert page.evaluate('qa.plugins.mobile.savedData.pipeline.config.exclude_rules') == [{'kind': 'note', 'path': 'Synthetic/B.md'}]
            collision = page.evaluate('qa.collidePreparation()')
            assert collision['fired'], 'Preparation must overlap a real excluded-note event'
            assert collision['error'] is None, collision['error']
            assert collision['held']['reason'] == 'scope-prepared-changed', collision
            assert collision['immediateStatus'] == 'ready', collision['immediateStatus']
            assert all(s['status'] != 'recovery-required' for s in collision['observed'])
            assert collision['before'] == collision['after'], 'An invalidated preparation must keep the accepted receipt'
            assert collision['state']['status'] == 'ready'
            assert collision['state']['attention'] is None, 'The scheduled note-event wake must clear transient attention'
            diagnostics = page.evaluate('qa.plugins.mobile.syncHost.diagnostics()')
            assert diagnostics['recoveryReason'] is None
            assert diagnostics['scope']['accepted']['fingerprint'] == collision['after']['fingerprint']
            assert diagnostics['scope']['accepted']['records'] > 0
            assert not collision['state']['session']['faulted']
            page.locator(toggle).uncheck()
            page.evaluate('qa.settle()')
            disabled_scroll = scroll()
            assert abs(disabled_scroll - before) < 8, 'Disabling sync must preserve the viewport'
            assert not page.locator(toggle).is_checked()
            page.locator(toggle).check()
            page.evaluate('qa.settle()')
            assert abs(scroll() - before) < 8, 'Re-enabling must preserve the viewport'
            assert page.evaluate('qa.state().status') == 'ready'
            background = page.evaluate("import('/scripts/indexeddb-abort-fixture.mjs').then(m => m.resumePlugin(qa))")
            (OUT / f'background-{mobile_mode}.json').write_text(json.dumps(background, indent=2), encoding='utf-8')
            assert background['injection']['aborted'] == 1
            assert background['status'] == 'ready', background
            assert not background['faulted'] and background['acceptedUnchanged'], background
            assert all(s['status'] != 'recovery-required' for s in background['observed']), background
            # The user's actual settings workflow must finish with the tab still open.
            page.evaluate("window.saveAttention=[];window.stopSaveTrace=qa.plugins.mobile.syncHost.subscribe(()=>{const a=qa.state().attention;if(a)saveAttention.push(a.kind);})")
            page.locator('#mobile-settings').get_by_role('button', name='Remove', exact=True).click()
            page.evaluate('qa.plugins.mobile.syncHost.resumeEasySync()')
            editing_status = page.locator('#mobile-settings [data-easy-status]').get_attribute('data-easy-status')
            page.locator('#mobile-settings').get_by_role('button', name='Save and apply', exact=True).click()
            page.evaluate('qa.settle()')
            saved = page.evaluate("({state:qa.state(),rules:qa.plugins.mobile.savedData.pipeline.config.exclude_rules,error:document.querySelector('#mobile-settings .kg-settings-message[data-error]')?.textContent??null})")
            (OUT / f'scope-save-{mobile_mode}.json').write_text(json.dumps(saved, indent=2), encoding='utf-8')
            assert saved['error'] is None, saved
            assert saved['rules'] == [] and saved['state']['scopeState']['pending'] is None, saved
            assert saved['state']['attention'] is None, saved['state']['attention']
            assert editing_status == 'editing', editing_status
            page.locator('#mobile-settings [data-exclusion-add]').click()
            page.locator('[data-exclusion-query]').fill('Synthetic/A.md')
            page.get_by_role('button', name='Choose headings · Synthetic/A.md', exact=True).click()
            page.get_by_role('button', name='Synthetic/A.md › Main', exact=True).click()
            page.locator('[data-exclusion-confirm]').click()
            page.locator('#mobile-settings').get_by_role('button', name='Save and apply', exact=True).click()
            page.evaluate('qa.settle()')
            heading_rules = page.evaluate('qa.plugins.mobile.savedData.pipeline.config.exclude_rules')
            assert len(heading_rules) == 1 and heading_rules[0]['kind'] == 'heading' and heading_rules[0]['headingPath'] == ['Main'], heading_rules
            assert page.locator('#mobile-settings .kg-settings-message[data-error]').count() == 0
            impact = page.evaluate('qa.plugins.mobile.previewScopeImpact({...qa.plugins.mobile.savedData.pipeline.config,exclude_rules:[]})')
            assert impact['added']['heading'] == 3 and impact['added']['note'] == 0, impact
            assert page.evaluate('qa.state().scopeState.pending') is None
            receiver = page.evaluate("""async () => {
                const host=qa.plugins.pc.syncHost,seen=[],off=host.subscribe(()=>{const a=host.state().attention;if(a)seen.push(a.kind);});
                const a=qa.state().scopeState.accepted,dir='Knowledge Map Sync/scoped-v1/'+qa.state().selected.vault+'/ops';
                const path=(await qa.apps.pc.vault.adapter.list(dir)).files.find(p=>p.split('/').at(-1).startsWith(a.scopeRef+'.'));
                qa.apps.pc.vault.emit('create',{path});
                await qa.settle();await host.settled();off();
                return {rules:qa.plugins.pc.savedData.pipeline.config.exclude_rules,seen,pending:host.scopeState().pending};
            }""")
            assert receiver['rules'] == heading_rules and receiver['pending'] is None, receiver
            assert not any(kind in ['conflict','recovery','unsaved','damaged'] for kind in receiver['seen']), receiver

            page.locator('#mobile-settings').get_by_role('button', name='Remove', exact=True).click()
            page.locator('#mobile-settings').get_by_role('button', name='Save and apply', exact=True).click()
            page.evaluate('qa.settle()')
            assert page.locator('#mobile-settings .kg-settings-message[data-error]').count() == 0
            assert page.evaluate('qa.plugins.mobile.savedData.pipeline.config.exclude_rules') == []
            assert page.evaluate('qa.state().attention') is None
            assert not any(kind in ['conflict','recovery','unsaved','damaged'] for kind in page.evaluate('saveAttention')), page.evaluate('saveAttention')
            page.evaluate('stopSaveTrace()')
            fork = page.evaluate('qa.concurrentScopes()')
            (OUT / f'conflict-{mobile_mode}.json').write_text(json.dumps(fork, indent=2), encoding='utf-8')
            for side in ['pc','mobile']:
                assert fork[side]['attention']['kind'] == 'conflict' and fork[side]['attention']['action'] == 'scope', fork
                assert fork[side]['acceptedUnchanged'], fork
            assert page.locator('#mobile-settings [data-easy-detail=reason] p').text_content() == 'scope-conflict'
            page.locator('#mobile-settings [data-easy-action=scope]').click()
            assert page.locator('[data-scope-choice]').count() == 2
            assert page.locator('[data-scope-choice][aria-checked=true]').count() == 0
            assert page.locator('[data-scope-confirm]').is_disabled()
            page.locator('[data-scope-cancel]').click()
            assert page.locator('[data-scope-choice]').count() == 0
            assert page.evaluate('qa.state().attention.action') == 'scope'


            assert not errors and not page.evaluate('qa.faults'), (errors, page.evaluate('qa.faults'))
            report = dict(mobile=mobile_mode, ancestorScroll=ancestor_scroll, before=before,
                          enabled=enabled_scroll, disabled=disabled_scroll, final=scroll(),
                          status=page.evaluate('qa.state().status'), collision=collision['held'],
                          receiptRetained=True, background=background, scopeSaveWithoutLeaving=True, repeatedSaves=3, wholeHeadingBranch=True, receiverFollowing=True, concurrentPreviewCancel=True, errors=errors, logs=logs)
            reports.append(report)
            page.screenshot(path=str(OUT / f'{mobile_mode}.png'), full_page=True)
            page.evaluate('qa.close()')
            context.close()
        context = browser.new_context()
        page = context.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/idb.html')
        storage = page.evaluate("import('/scripts/indexeddb-abort-fixture.mjs').then(m => m.checkStoreAborts())")
        (OUT / 'storage-aborts.json').write_text(json.dumps(storage, indent=2), encoding='utf-8')
        for key in ['read', 'list', 'inventory']:
            assert storage[key]['error'] is None and storage[key]['aborted'] == 1 and storage[key]['transactions'] == 2, storage
        assert storage['twoAborts']['error'] is None and storage['twoAborts']['aborted'] == 2 and storage['twoAborts']['transactions'] == 3, storage
        assert storage['twoAborts']['value'] == 'original'
        assert storage['twoInventoryAborts']['error'] is None and storage['twoInventoryAborts']['aborted'] == 2 and storage['twoInventoryAborts']['transactions'] == 3, storage
        assert storage['twoInventoryAborts']['value']['complete'] is True and storage['twoInventoryAborts']['value']['bytes'] == 8, storage
        assert storage['read']['value'] == 'original'
        assert storage['list']['value'] == ['records/one']
        assert storage['inventory']['value']['complete']
        assert storage['partialList']['value'] == ['records/one'] and storage['partialList']['aborted'] == 1
        assert storage['partialInventory']['value'] == {'files': [{'name': 'records/one', 'bytes': 8}], 'bytes': 8, 'complete': True}
        assert storage['boundedInventory']['value']['complete'] is False and storage['boundedInventory']['transactions'] == 1
        assert storage['persistent']['error'] == 'sync-idb-transaction-aborted' and storage['persistent']['transactions'] == 3
        assert storage['validation']['error'] == 'sync-idb-read-budget' and storage['validation']['transactions'] == 1
        assert storage['write']['error'] == 'sync-idb-create-aborted' and storage['write']['transactions'] == 1
        assert storage['cancelledRow'] is None and storage['duplicate'] == 'exists' and storage['original'] == 'original'
        context.close()
        browser.close()
    (OUT / 'result.json').write_text(json.dumps(reports, indent=2), encoding='utf-8')
    print(json.dumps(dict(passed=len(reports), output=str(OUT), results=reports, storage=storage)))
finally:
    server.shutdown()
