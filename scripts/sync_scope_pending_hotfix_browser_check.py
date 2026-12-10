"""Production settings DOM: an ordinary pending layout opens publication review."""
from pathlib import Path
import json, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
source=(ROOT/'scripts/sync_scope_entry_browser_check.py').read_text(encoding='utf-8')
start=source.index('HTML = ');end=source.index('\nreports = []');exec(source[start:end])
rows=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  for mode in ['normal','advanced']:
   page=browser.new_page(viewport={'width':1400,'height':1100})
   page.goto(f'http://127.0.0.1:{server.server_port}/?mobile=true');page.wait_for_function('window.ready');page.evaluate('qa.enable()')
   page.evaluate("""mode=>{const p=qa.plugins.mobile,h=p.syncHost,state=h.state(),scoped=h.scopeState(),snapshot={schemaVersion:3,revision:0,groups:{},structures:{}};
    h.state=()=>({...state,scopeState:{...scoped,pending:{record:{kind:'layout'}}},attention:mode==='normal'?null:{kind:'draftReview',reason:'publication-review-required',action:'publish'},publication:{armed:false,closed:false},session:{...state.session,pending:{id:'a'.repeat(32),proposal:snapshot},localState:null}});
    h.scopeState=()=>({...scoped,pending:{id:'a'.repeat(32),record:{kind:'layout'}}});
    const easy=h.easySyncState();h.easySyncState=()=>({...easy,phase:'active',reason:'publication-review-required'});
    h.previewPublication=async()=>({kind:'publication-review',token:{},pending:{proposal:snapshot},accepted:snapshot});
    p.settingTab.display();} """,mode)
   if mode=='advanced':
    page.evaluate('qa.plugins.mobile.syncSettingsPanel.openAttention()')
    page.locator('#mobile-settings [data-sync-action="restore"]').click()
   else:
    target=page.locator('#mobile-settings [data-easy-action="publish"]')
    if target.count():target.click()
   page.wait_for_timeout(300)
   title=page.locator('.modal h2').all_text_contents()
   rows.append({'mode':mode,'publicationReviewOpened':any('pending layout' in x.lower() for x in title),'titles':title})
   page.evaluate('qa.close()');page.close()
  browser.close()
 print(json.dumps(rows),flush=True);assert all(r['publicationReviewOpened'] for r in rows),rows
finally:server.shutdown()
