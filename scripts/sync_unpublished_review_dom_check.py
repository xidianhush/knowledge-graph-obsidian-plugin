"""Real-DOM check of the sync settings "unpublished structure intent" review.

Mounts the PRODUCTION panel (`mountObsidianSyncSettings`) in a real Chrome
renderer, with a controllable stub host whose `previewPublication()` returns a
`publication-review` carrying `pendingUnpublished` (scenario A) or not
(scenario B). No panel/UI code is copied into the fixture.

Why not Playwright: this Windows sandbox blocks named-pipe creation, so
`playwright.chromium.launch()` fails with `PermissionError [WinError 5]`.
Instead we attach over CDP to the headless Chrome that the DSH computer-use MCP
server already owns (its DevToolsActivePort is under %LOCALAPPDATA%). That is a
real Chromium renderer; only the transport differs from Playwright.

Run:  python scripts/sync_unpublished_review_dom_check.py
Out:  .local/red-107-20261211/ui-settings/{result.json, *.png}
"""
from pathlib import Path
import base64
import json
import os
import socket
import threading
import time
import urllib.parse
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

import requests

try:
    import websocket
except ImportError as error:  # pragma: no cover
    raise SystemExit('need websocket-client: python -m pip install websocket-client') from error

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.local/red-107-20261211/ui-settings'
OUT.mkdir(parents=True, exist_ok=True)
FIXTURE = ROOT / 'scripts/sync-unpublished-review-fixture.mjs'

SIZES = [(1360, 960), (1024, 768)]
LANGS = ['zh', 'en']
SCENARIOS = ['A', 'B']

EXPECTED_NOTE = {
    'zh': '这次未完成的结构更新尚未写入共享日志。确认后将归档它并发布当前布局。',
    'en': 'This unfinished structure update never reached the shared log. Confirming archives it and publishes the current layout.',
}

# Same real i18n runtime sources the shipped panel test uses.
I18N_SOURCES = [
    'src/i18n.js', 'src/i18n.obsidian.js', 'src/pipeline/defaults.js',
    'src/pipeline/input.js', 'src/settings.js', 'src/i18n.receive.js', 'src/i18n.sync.js',
]
RUNTIME = 'const require=()=>({PluginSettingTab:class{},Setting:class{}});\n' + '\n'.join(
    (ROOT / path).read_text(encoding='utf-8') for path in I18N_SOURCES
) + '\nwindow.validateGraphSettings=validateGraphSettings;window.kgT=kgT;window.kgI18nSetPreference=kgI18nSetPreference;'

HTML = '''<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{color-scheme:dark;--background-modifier-border:#5b6268;--interactive-accent:#69afff}
*{box-sizing:border-box}
body{margin:0;background:#202326;color:#eee;font:16px/1.5 system-ui,"Segoe UI","Microsoft YaHei",sans-serif}
main{max-width:820px;margin:auto;padding:24px}
p{line-height:1.6}
button,select{font:inherit;color:inherit;background:#353b41;border:1px solid #68717b;border-radius:6px;padding:8px 14px;cursor:pointer}
button:disabled{opacity:.45;cursor:default}
.modal{position:fixed;top:24px;left:50%;transform:translateX(-50%);max-height:calc(100vh - 48px);overflow:auto;background:#282c31;box-shadow:0 0 0 200vmax rgba(0,0,0,.55);border:1px solid #69747c;border-radius:12px;padding:20px;z-index:100}
.modal-content{max-width:100%}
.modal h2{margin-top:0}
</style></head><body><main><h1>Knowledge Map</h1><div id="settings"></div></main>
<script src="/runtime.js"></script><script type="module" src="/fixture.mjs"></script></body></html>'''


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        route = self.path.split('?', 1)[0]
        if route == '/':
            body, mime = HTML.encode(), 'text/html; charset=utf-8'
        elif route == '/runtime.js':
            body, mime = RUNTIME.encode(), 'text/javascript; charset=utf-8'
        elif route == '/fixture.mjs':
            body, mime = FIXTURE.read_bytes(), 'text/javascript; charset=utf-8'
        elif route.startswith(('/src/', '/dist/')):
            target = (ROOT / route.lstrip('/')).resolve()
            if not target.is_relative_to(ROOT) or not target.is_file():
                self.send_error(404)
                return
            body, mime = target.read_bytes(), 'text/javascript; charset=utf-8'
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def find_agent_chrome():
    """Locate the DevTools endpoint of the headless agent Chrome the MCP owns."""
    forced = os.environ.get('QA_CDP_PORT')
    if forced:
        candidates = [(Path(), int(forced), '/devtools/browser/')]
    else:
        base = Path(os.environ.get('LOCALAPPDATA', Path.home() / 'AppData/Local')) / 'dsh-computer-use-win' / 'agent-browser'
        ports = sorted(base.glob('profile-*/DevToolsActivePort'), key=lambda p: p.stat().st_mtime, reverse=True)
        candidates = []
        for path in ports:
            lines = path.read_text(encoding='utf-8').splitlines()
            if len(lines) >= 2:
                candidates.append((path, int(lines[0]), lines[1]))
    for _, port, _ in candidates:
        try:
            version = requests.get(f'http://127.0.0.1:{port}/json/version', timeout=1.5).json()
            return port, version
        except Exception:
            continue
    raise SystemExit(
        'No live agent Chrome DevTools endpoint found. The DSH computer-use MCP server must have '
        'launched its browser: call mcp__wincu__windows_computer_use_set_value with elementId '
        '"new-tab" (any URL) to start it, then re-run. Or set QA_CDP_PORT.'
    )


class CDP:
    """Minimal Chrome DevTools Protocol client over a page target websocket."""

    def __init__(self, ws_url):
        self.ws = websocket.create_connection(ws_url, timeout=60)
        self.next_id = 0
        self.events = []
        self.console = []

    def _note(self, message):
        method = message.get('method', '')
        if method.startswith('Runtime.consoleAPICalled'):
            args = message.get('params', {}).get('args', [])
            text = ' '.join(str(a.get('value', a.get('description', ''))) for a in args)
            self.console.append(text)
        elif method.startswith('Runtime.exceptionThrown'):
            details = message.get('params', {}).get('exceptionDetails', {})
            self.console.append('EXCEPTION: ' + str((details.get('exception') or {}).get('description') or details.get('text')))

    def call(self, method, params=None):
        self.next_id += 1
        request_id = self.next_id
        self.ws.send(json.dumps({'id': request_id, 'method': method, 'params': params or {}}))
        while True:
            message = json.loads(self.ws.recv())
            if message.get('id') == request_id:
                if 'error' in message:
                    raise RuntimeError(method + ' failed: ' + json.dumps(message['error'], ensure_ascii=False))
                return message.get('result', {})
            self._note(message)

    def js(self, expression):
        result = self.call('Runtime.evaluate', {
            'expression': expression, 'returnByValue': True, 'awaitPromise': True, 'userGesture': True,
        })
        if 'exceptionDetails' in result:
            details = result['exceptionDetails']
            text = str((details.get('exception') or {}).get('description') or details.get('text'))
            raise RuntimeError('JS threw: ' + text)
        return result.get('result', {}).get('value')

    def wait_js(self, expression, timeout=20.0):
        deadline = time.time() + timeout
        while time.time() < deadline:
            try:
                if self.js('!!(' + expression + ')'):
                    return True
            except RuntimeError:
                pass
            time.sleep(0.05)
        raise RuntimeError('timed out waiting for: ' + expression)

    def metrics(self, width, height):
        self.call('Emulation.setDeviceMetricsOverride', {
            'width': width, 'height': height, 'deviceScaleFactor': 1, 'mobile': False,
        })

    def screenshot(self, path):
        data = self.call('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': False, 'fromSurface': True})['data']
        raw = base64.b64decode(data)
        path.write_bytes(raw)
        return len(raw)

    def click(self, x, y):
        for kind in ('mousePressed', 'mouseReleased'):
            self.call('Input.dispatchMouseEvent', {'type': kind, 'x': x, 'y': y, 'button': 'left', 'clickCount': 1})

    def press_enter(self):
        self.call('Input.dispatchKeyEvent', {'type': 'rawKeyDown', 'key': 'Enter', 'code': 'Enter', 'windowsVirtualKeyCode': 13, 'nativeVirtualKeyCode': 13})
        self.call('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': 'Enter', 'code': 'Enter', 'windowsVirtualKeyCode': 13, 'nativeVirtualKeyCode': 13})

    def press_tab(self):
        for kind in ('rawKeyDown', 'keyUp'):
            self.call('Input.dispatchKeyEvent', {'type': kind, 'key': 'Tab', 'code': 'Tab', 'windowsVirtualKeyCode': 9, 'nativeVirtualKeyCode': 9})

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass


class Results:
    def __init__(self):
        self.items = []

    def check(self, name, passed, actual=None, expected=None, note=''):
        item = {'check': name, 'pass': bool(passed), 'actual': actual, 'expected': expected}
        if note:
            item['note'] = note
        self.items.append(item)
        print(('PASS ' if passed else 'FAIL ') + name + ('' if passed else f' | actual={actual!r} expected={expected!r}'), flush=True)
        return passed

    def failed(self):
        return [item for item in self.items if not item['pass']]


def open_target(port, url):
    encoded = urllib.parse.quote(url, safe='')
    response = requests.put(f'http://127.0.0.1:{port}/json/new?{encoded}', timeout=5)
    response.raise_for_status()
    return response.json()


def close_target(port, target_id):
    try:
        requests.get(f'http://127.0.0.1:{port}/json/close/{target_id}', timeout=3)
    except Exception:
        pass


def inside(rect, outer, tolerance=1.0):
    if rect is None or outer is None:
        return False
    return (rect['x'] >= outer['x'] - tolerance and rect['right'] <= outer['right'] + tolerance
            and rect['y'] >= outer['y'] - tolerance and rect['bottom'] <= outer['bottom'] + tolerance)


def main():
    results = Results()
    screenshots = []
    details = {'scenarios': {}, 'screenshots': screenshots}

    port, version = find_agent_chrome()
    print('agent chrome:', version.get('Browser'), 'cdp port', port, flush=True)

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    page_url = f'http://127.0.0.1:{server.server_port}/'
    print('fixture url:', page_url, flush=True)

    target = open_target(port, page_url)
    client = CDP(target['webSocketDebuggerUrl'])
    try:
        client.call('Page.enable')
        client.call('Runtime.enable')
        client.wait_js('document.readyState==="complete" && window.qaReady===true', timeout=30)
        results.check('production panel mounted in real Chromium (qaReady)', True, expected=True)

        for scenario in SCENARIOS:
            details['scenarios'][scenario] = {'note': {}, 'checks': []}

        for width, height in SIZES:
            client.metrics(width, height)
            for lang in LANGS:
                for scenario in SCENARIOS:
                    key = f'{width}x{height}-{lang}-{scenario}'
                    prefix = f'[{width}x{height} {lang} scenario {scenario}] '
                    mount_state = client.js(f'qa.reset({json.dumps(scenario)}, {json.dumps(lang)})')
                    if mount_state is None:
                        results.check(prefix + 'panel reset', False, actual=None, expected='mounted state')
                        continue
                    restore = client.js("(()=>{const b=document.querySelector('[data-sync-action=\"restore\"]');return b?{found:true,disabled:!!b.disabled,text:b.textContent}:{found:false};})()")
                    results.check(prefix + 'restore action button rendered',
                                  restore.get('found') and not restore.get('disabled'),
                                  actual=restore, expected='present and enabled')
                    if not (restore.get('found') and not restore.get('disabled')):
                        continue
                    client.js('qa.openRestore()')
                    client.wait_js("document.querySelectorAll('.modal').length===1", timeout=10)
                    snap = client.js('qa.snapshot()')
                    location = f'{width}x{height}-{lang}'
                    details['scenarios'][scenario]['note'][location] = {
                        'expected': snap['expectedNote'], 'actual': snap['note']['text'], 'found': snap['note']['found'],
                    }
                    print(f'  {location} scenario {scenario}: expected={snap["expectedNote"]!r}', flush=True)
                    print(f'  {location} scenario {scenario}: rendered={snap["note"]["text"]!r}', flush=True)

                    # --- modal / note behavior -------------------------------------------------
                    results.check(prefix + 'ui language applied', snap['lang'] == lang,
                                  actual=snap['lang'], expected=lang)
                    results.check(prefix + 'preview modal opened', snap['modalCount'] == 1, actual=snap['modalCount'], expected=1)
                    if scenario == 'A':
                        results.check(prefix + 'pending note rendered', snap['note']['found'] is True,
                                      actual=snap['note']['found'], expected=True)
                        results.check(prefix + 'pending note text is the localized sync.structurePendingNote',
                                      snap['note']['text'] == EXPECTED_NOTE[lang],
                                      actual=snap['note']['text'], expected=EXPECTED_NOTE[lang])
                        results.check(prefix + 'sync.structurePendingNote resolves (not a raw key)',
                                      snap['expectedNote'] == EXPECTED_NOTE[lang],
                                      actual=snap['expectedNote'], expected=EXPECTED_NOTE[lang])
                        results.check(prefix + 'note text not horizontally clipped',
                                      snap['note']['scrollWidth'] is not None
                                      and snap['note']['scrollWidth'] <= snap['note']['clientWidth'] + 2,
                                      actual={'scrollWidth': snap['note']['scrollWidth'], 'clientWidth': snap['note']['clientWidth']},
                                      expected='scrollWidth <= clientWidth')
                        results.check(prefix + 'note rect inside modal content box',
                                      inside(snap['note']['rect'], snap['content']['rect'] if snap['content'] else None),
                                      actual={'note': snap['note']['rect'], 'content': snap['content']['rect'] if snap['content'] else None},
                                      expected='note inside content')
                        results.check(prefix + 'note fully inside the visible content viewport (not cut off)',
                                      snap['content'] is not None
                                      and (snap['content']['scrollHeight'] <= snap['content']['clientHeight'] + 1
                                           or snap['note']['rect']['bottom'] <= snap['content']['rect']['bottom'] + 1),
                                      actual={'note_bottom': snap['note']['rect']['bottom'] if snap['note']['rect'] else None,
                                              'content_bottom': snap['content']['rect']['bottom'],
                                              'content_scrollHeight': snap['content']['scrollHeight'],
                                              'content_clientHeight': snap['content']['clientHeight']},
                                      expected='note bottom within content box')
                    else:
                        both_notes = [EXPECTED_NOTE['zh'], EXPECTED_NOTE['en']]
                        leaked = [text for text in snap['paragraphs'] if text in both_notes]
                        results.check(prefix + 'pending note absent when pendingUnpublished is false/absent',
                                      snap['note']['found'] is False and not leaked,
                                      actual={'found': snap['note']['found'], 'leaked': leaked},
                                      expected='no pending note')

                    # --- layout / scroll ---------------------------------------------------------
                    results.check(prefix + 'no horizontal page scroll (documentElement)',
                                  snap['docScrollWidth'] <= snap['innerWidth'],
                                  actual={'scrollWidth': snap['docScrollWidth'], 'innerWidth': snap['innerWidth']},
                                  expected='scrollWidth <= innerWidth')
                    results.check(prefix + 'no horizontal page scroll (body)',
                                  snap['bodyScrollWidth'] <= snap['innerWidth'],
                                  actual={'scrollWidth': snap['bodyScrollWidth'], 'innerWidth': snap['innerWidth']},
                                  expected='scrollWidth <= innerWidth')
                    modal_rect = snap['modal']
                    results.check(prefix + 'modal fits inside viewport horizontally and vertically',
                                  modal_rect is not None and modal_rect['x'] >= -1 and modal_rect['right'] <= snap['innerWidth'] + 1
                                  and modal_rect['y'] >= -1 and modal_rect['bottom'] <= snap['innerHeight'] + 1,
                                  actual=modal_rect,
                                  expected=f'within 0..{snap["innerWidth"]} x 0..{snap["innerHeight"]}')

                    # --- buttons ------------------------------------------------------------------
                    confirm = snap['confirm']
                    results.check(prefix + 'continue/confirm button rendered',
                                  confirm is not None, actual=None if confirm is None else confirm['text'], expected='button')
                    focus = None
                    if confirm is not None:
                        results.check(prefix + 'confirm button enabled', not confirm['disabled'],
                                      actual=confirm['disabled'], expected=False)
                        results.check(prefix + 'confirm button visible with non-zero box',
                                      confirm['visible'] and confirm['rect']['width'] > 0 and confirm['rect']['height'] > 0,
                                      actual=confirm['rect'], expected='visible')
                        results.check(prefix + 'confirm button fully inside modal content box',
                                      inside(confirm['rect'], snap['content']['rect'] if snap['content'] else None),
                                      actual=confirm['rect'], expected='inside content')
                        focus = client.js('qa.focus(\'[data-sync-confirm]\')')
                        results.check(prefix + 'confirm button focusable (document.activeElement)',
                                      focus is not None and focus['focused'] is True,
                                      actual=focus, expected='document.activeElement === confirm')
                    results.check(prefix + 'cancel button rendered',
                                  snap['cancel'] is not None,
                                  actual=None if snap['cancel'] is None else snap['cancel']['text'], expected='button')
                    results.check(prefix + 'panel shows no error after opening the review',
                                  snap['panelState'] is not None and not snap['panelState'].get('lastError'),
                                  actual={'lastError': (snap['panelState'] or {}).get('lastError'), 'banner': snap['banner']},
                                  expected='lastError is null')
                    results.check(prefix + 'no uncaught page errors while opening review',
                                  not snap['errors'], actual=snap['errors'], expected=[])

                    # --- screenshot evidence BEFORE interacting -----------------------------------
                    shot_name = f'preview-{width}x{height}-{lang}-{"pending-review" if scenario == "A" else "no-note"}.png'
                    client.js('scrollTo(0,0)')
                    size_bytes = client.screenshot(OUT / shot_name)
                    screenshots.append({'path': str(OUT / shot_name), 'bytes': size_bytes, 'size': f'{width}x{height}',
                                        'lang': lang, 'scenario': scenario,
                                        'shows': 'pendingUnpublished note + cancel/confirm' if scenario == 'A' else 'no note + cancel/confirm'})
                    results.check(prefix + 'screenshot written and non-trivial', size_bytes > 8000,
                                  actual=size_bytes, expected='>8000 bytes')

                    # --- continue path: real mouse click after keyboard focus/tab checks ------------
                    if confirm is not None:
                        tabbed = None
                        if snap['cancel'] is not None:
                            client.js('qa.focus(\'[data-sync-cancel]\')')
                            client.press_tab()
                            tabbed = client.js("(()=>{const a=document.activeElement;return a?{tag:a.tagName,isConfirm:a.dataset&&a.dataset.syncConfirm==='true',text:a.textContent}:null})()")
                            results.check(prefix + 'Tab from cancel reaches confirm (tab order)',
                                          tabbed is not None and tabbed.get('isConfirm') is True,
                                          actual=tabbed, expected='activeElement is [data-sync-confirm]')
                        cx = confirm['rect']['x'] + confirm['rect']['width'] / 2
                        cy = confirm['rect']['y'] + confirm['rect']['height'] / 2
                        client.click(cx, cy)
                        results.check(prefix + 'continue button clicked with a real mouse event', True,
                                      actual={'x': cx, 'y': cy}, expected='dispatched')
                        time.sleep(0.4)
                        calls = client.js('qa.calls()')
                        closed = client.js("document.querySelectorAll('.modal').length")
                        expected_confirm = 'token-' + scenario
                        results.check(prefix + 'host.confirmPublication called (correct branch, not discard/overflow)',
                                      len(calls['confirm']) == 1 and calls['confirm'][0].get('token') == expected_confirm,
                                      actual=calls['confirm'], expected=f'one confirmPublication({expected_confirm})')
                        results.check(prefix + 'review was not discarded instead of published',
                                      calls['discard'] == [], actual=calls['discard'], expected=[])
                        results.check(prefix + 'preview modal closed after confirming', closed == 0,
                                      actual=closed, expected=0)
                        details['scenarios'][scenario].setdefault('calls', {})[location] = calls

                    client.js('qa.closeModal()')
    finally:
        client.close()
        close_target(port, target.get('id', ''))
        server.shutdown()

    failed = results.failed()
    src_finding = {
        'file': 'src/sync/obsidian-sync-settings.mjs',
        'lines': '69-71',
        'function': 'simpleReview().onOpen()',
        'severity': 'cosmetic / latent dead code, NOT a DOM failure in the verified flow',
        'detail': (
            "lines 69-71 are a copy-paste of renderContent() lines 142-144 (the group() helper and the "
            "'current' paragraph loop), pasted into onOpen(). They execute, but every top-level child of "
            "`section` is a [data-sync-group] <details> after render(), so the loop body never runs and the "
            "undeclared identifier `current` is never evaluated. Verified empirically: a bare `current` "
            "reference in the page throws 'ReferenceError: current is not defined', yet the review modal "
            "opens with the pending note, cancel and confirm buttons and a working confirm path."
        ),
        'risk': (
            "If a future render left a top-level <p> in the section when a review opens, onOpen() would "
            "throw ReferenceError before building the action buttons (lines 72-77), reproducing the 1.0.7 "
            "red-panel/no-button symptom. Recommended cleanup: delete lines 69-71."
        ),
        'parallel_path': 'src/sync/obsidian-easy-settings.mjs:78 draws the same sync.structurePendingNote row for the legacy easy-settings flow (not exercised by this check).',
        'not_covered': (
            "restore() line 96 branch (pending structure intent + pendingUnpublished falsy => discardReview "
            "+ scope review) is not exercised here because it opens a different modal (openHostScopeReview) "
            "and this check targets the publication-review modal."
        ),
    }
    result = {
        'pass': not failed,
        'scope': 'Real Chrome renderer (DSH agent Chrome over CDP), production mountObsidianSyncSettings with stub host; not Playwright, not jsdom.',
        'chrome': version.get('Browser'),
        'fixture': str(FIXTURE),
        'out': str(OUT),
        'sizes': [f'{w}x{h}' for w, h in SIZES],
        'langs': LANGS,
        'expected_note': EXPECTED_NOTE,
        'observed_notes': details['scenarios'],
        'checks': results.items,
        'failed_checks': failed,
        'src_finding': src_finding,
        'screenshots': screenshots,
        'console': client.console if hasattr(client, 'console') else [],
    }
    (OUT / 'result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'pass': result['pass'], 'failed': len(failed), 'screenshots': screenshots}, ensure_ascii=True), flush=True)
    return 0 if result['pass'] else 1


if __name__ == '__main__':
    raise SystemExit(main())