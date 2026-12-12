"""RED/GREEN for the sync notice: transient 'updating' must not reflow the graph.

The production notice used to prepend a document-flow row for every attention,
including the transient `updating` state that appears on each layout commit.
That row pushed the graph host down and triggered a canvas resize mid-drag.

Product contract checked here:
  * `updating` attention never renders a visible row, never changes the graph
    host height and never calls refreshGraph;
  * a real attention row still renders, reflows once and refreshes once;
  * clearing the row restores the original height;
  * rapid null/updating churn causes no layout churn and no refresh calls.

Run with full file access (Playwright needs named pipes):
  python scripts/sync_notice_layout_stability_check.py
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import threading, json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
checks = []

EXPECT = {
    'sync.easy.status.updating': 'Updating the graph layout…',
    'sync.easy.status.notes': 'Layout sync is waiting for compatible notes and graph structure.',
}

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        try:
            for width, height, touch in [(1360, 960, False), (1194, 834, True)]:
                page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=touch)
                page.goto('http://127.0.0.1:' + str(server.server_port) + '/manifest.json')
                page.evaluate("""async()=>{
                  document.body.style.margin='0';
                  document.body.innerHTML='<main><div id=graph style="position:relative;height:600px;outline:1px solid #333"></div></main>';
                  const {mountObsidianSyncNotice}=await import('/src/sync/obsidian-sync-notice.mjs');
                  window.state={status:'ready',attention:null,session:{initialized:true},selected:{vault:'a'}};
                  let observer=null;
                  window.refreshCalls=0;
                  const host={state:()=>state,easySyncState:()=>({phase:'active',authorization:{authorized:true,enabled:true}}),subscribe:f=>{observer=f;return()=>{};}};
                  window.renderAttention=a=>{state.attention=a;observer();};
                  window.notice=mountObsidianSyncNotice({container:document.querySelector('main'),graphHost:document.querySelector('#graph'),host,app:{},Modal:class{},t:k=>({...__EXPECT__}[k]??k),refreshGraph:()=>{window.refreshCalls++;}});
                  window.rafWait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                }""".replace('__EXPECT__', json.dumps(EXPECT)))
                page.evaluate('rafWait()')

                def snap():
                    return page.evaluate("""()=>({
                      rowVisible: (()=>{const r=document.querySelector('[data-sync-notice]');const s=getComputedStyle(r);return s.display!=='none'&&!r.hidden&&r.getBoundingClientRect().height>0;})(),
                      rowHeight: document.querySelector('[data-sync-notice]').getBoundingClientRect().height,
                      graphHeight: document.querySelector('#graph').style.height,
                      graphRectHeight: document.querySelector('#graph').getBoundingClientRect().height,
                      refreshCalls: window.refreshCalls,
                      text: document.querySelector('[data-sync-notice] span').textContent
                    })""")

                def fail(message, extra):
                    raise AssertionError(message + ' :: ' + json.dumps(extra))

                initial = snap()
                if initial['rowVisible']:
                    fail('initial mount should not add a visible row', initial)

                # 1. transient updating: silent, no reflow, no refresh
                page.evaluate("renderAttention({kind:'updating',reason:'scoped-view-changed',action:null})")
                page.evaluate('rafWait()')
                state = snap()
                if state['rowVisible']:
                    fail('updating attention must not render a visible row', state)
                if state['graphHeight'] != initial['graphHeight'] or abs(state['graphRectHeight'] - 600) > 0.5:
                    fail('updating attention must not change the graph height', state)
                if state['refreshCalls'] != initial['refreshCalls']:
                    fail('updating attention must not call refreshGraph', state)

                # 2. rapid churn between null and updating: still no layout churn
                page.evaluate("""async()=>{
                  for (let i=0;i<12;i++){renderAttention(null);await rafWait();renderAttention({kind:'updating',reason:'layout-busy',action:null});await rafWait();}
                }""")
                page.evaluate('rafWait()')
                state = snap()
                if state['rowVisible'] or state['graphHeight'] != initial['graphHeight'] or state['refreshCalls'] != initial['refreshCalls']:
                    fail('null/updating churn must not reflow or refresh the graph', state)

                # 3. a real attention row still works: visible row, one refresh, host shrinks
                page.evaluate("renderAttention({kind:'notes',reason:'graph-incompatible',action:'check'})")
                page.evaluate('rafWait()')
                state = snap()
                if not state['rowVisible']:
                    fail('real attention must render a visible row', state)
                if state['graphHeight'] == '' or 'calc(100% - ' not in state['graphHeight']:
                    fail('real attention must reserve space above the graph', state)
                if state['graphRectHeight'] >= 600:
                    fail('graph host must shrink when a real row is shown', state)
                if state['refreshCalls'] <= initial['refreshCalls']:
                    fail('real attention must refresh the canvas once', state)
                if EXPECT['sync.easy.status.notes'] not in state['text']:
                    fail('real attention must show its message', state)
                if 'Updating the graph layout' in state['text']:
                    fail('updating copy must never leak into a real row', state)

                # 4. clearing restores the original height
                page.evaluate('renderAttention(null)')
                page.evaluate('rafWait()')
                state = snap()
                if state['rowVisible'] or state['graphHeight'] != initial['graphHeight'] or abs(state['graphRectHeight'] - 600) > 0.5:
                    fail('clearing attention must restore the graph height', state)

                checks.append(str(width) + 'x' + str(height) + ' silent updating / churn / real row / restore')
                page.close()
        finally:
            browser.close()
finally:
    server.shutdown()
print(json.dumps({'pass': True, 'checks': checks}, ensure_ascii=False))
