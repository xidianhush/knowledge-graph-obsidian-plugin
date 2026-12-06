"""SC-16 production bundle: graph rebuild retains live stale review; close releases it."""
from pathlib import Path
import json, threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
import tempfile
BASE=ROOT/'.local/sc16-live-review';BASE.mkdir(parents=True,exist_ok=True)
OUT=Path(tempfile.mkdtemp(dir=BASE))
source=(ROOT/'scripts/sync_scope_entry_browser_check.py').read_text(encoding='utf-8')
start=source.index('HTML = ');end=source.index('\nreports = []')
exec(source[start:end])
reports=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  for mobile in [False,True]:
   context=browser.new_context(viewport={'width':1400,'height':1100})
   page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?mobile={str(mobile).lower()}');page.wait_for_function('window.ready')
   page.evaluate('qa.enable()')
   page.evaluate('''async()=>{const p=qa.plugins.mobile,d=structuredClone(p.savedData);d.pipeline.config.exclude_rules=[];await p.saveGraphSettings(d);await qa.settle();await qa.plugins.pc.syncHost.resumeEasySync();await qa.settle();}''')
   fork=page.evaluate('qa.concurrentScopes()')
   assert all(v['attention']['action']=='scope' for v in fork.values()),fork
   page.evaluate('''() => {const h=qa.plugins.mobile.syncHost,original=h.previewScope;h.previewScope=async(...args)=>{const r=await original(...args);window.liveReview=r;if(!window.previewReleased){window.previewPending=true;await new Promise(resolve=>window.releasePreview=()=>{window.previewReleased=true;resolve();});}return r;};window.initialAccepted=structuredClone(h.scopeState().accepted);window.initialView=structuredClone(h.store.snapshot());}''')
   page.locator('#mobile-graph [data-sync-notice] button').first.click()
   page.wait_for_function('window.previewPending');assert page.locator('[data-scope-choice]').count()==0
   old=page.evaluate('liveReview');choice=next(o for o in old['options'] if any(r['path']=='Synthetic/A.md' for r in o['contract']['scope']['exclude_rules']))
   late=page.evaluate('''async()=>{const h=qa.plugins.pc.syncHost,r=await h.previewScope(),o=r.options.find(o=>o.contract.scope.exclude_rules.some(r=>r.path==='Synthetic/A.md'));const before=(await qa.apps.pc.vault.adapter.list('Knowledge Map Sync/scoped-v1/'+h.state().selected.vault+'/ops')).files;const result=await h.confirmScope(r.token,o.id);const dir='Knowledge Map Sync/scoped-v1/'+h.state().selected.vault+'/ops',paths=(await qa.apps.pc.vault.adapter.list(dir)).files,added=paths.filter(p=>!before.includes(p));window.oldReview=liveReview;for(const path of added)qa.apps.mobile.vault.emit('create',{path});await qa.settle();return {result,added};}''')
   assert len(late['added'])==1,late
   if mobile:
    page.evaluate('qa.apps.mobile.leaves[0].view.onClose()')
   page.evaluate('releasePreview()');page.evaluate('new Promise(r=>setTimeout(r,500))')
   if mobile:
    assert page.locator('[data-scope-choice]').count()==0,'closed view must reject late modal'
    reports.append({'pendingPreview':True,'closedBeforePreviewResolved':True,'lateModalCleaned':True});page.evaluate('qa.close()');context.close();continue
   page.screenshot(path=str(OUT/f'pending-preview-after-{mobile}.png'))
   observed={'mobileMode':mobile,'reviewOpen':page.locator('[data-scope-choice]').count()==2,'newDecisionFiles':late['added'],'entry':'graph-notice','expected':'keep live review invalidated for refresh'}
   (OUT/f'pending-preview-observation-{mobile}.json').write_text(json.dumps(observed,indent=2),encoding='utf-8')
   assert observed['reviewOpen'],'same window remains open'
   page.locator('[data-scope-choice]').first.click()
   assert page.locator('[data-scope-confirm]').is_disabled(),'late obsolete preview cannot enable confirmation'
   assert page.locator('[data-scope-confirm]').is_disabled(),'new decision disables old confirmation'
   stale=page.evaluate('''async(id)=>{const h=qa.plugins.mobile.syncHost;return await h.confirmScope(oldReview.token,id);}''',choice['id'])
   assert stale['kind']=='held' and stale['reason'] in ['scope-review-changed','scope-review-expired'],stale
   page.screenshot(path=str(OUT/f'browser-stale-{mobile}.png'))
   page.locator('[data-scope-refresh]').click()
   page.wait_for_function('liveReview.token!==oldReview.token')
   assert page.locator('[data-scope-confirm]').is_disabled()
   assert page.locator('[data-scope-choice][aria-checked=true]').count()==0
   state=page.evaluate('''()=>({rules:qa.plugins.mobile.savedData.pipeline.config.exclude_rules,groups:qa.plugins.mobile.syncHost.store.snapshot().groups,initialGroups:initialView.groups,count:liveReview.options.length,faults:qa.faults})''')
   assert state['rules']==[{'kind':'note','path':'Synthetic/A.md'}] and state['groups']==state['initialGroups'],state
   page.evaluate('qa.apps.mobile.leaves[0].view.onClose()');assert page.locator('[data-scope-choice]').count()==0,'closing the graph must release its review'
   assert not errors and not state['faults'],(errors,state['faults'])
   reports.append({'mobileMode':mobile,'passed':True,'staleResult':stale,'sameLiveWindowInvalidated':True,'refreshedOptions':state['count'],'noDefaultChoice':True,'newScopeAppliedWithoutStaleConfirmation':True,'graphCloseCleansReview':True})
   page.evaluate('qa.close()');context.close()
  browser.close()
 (OUT/'pending-preview-result.json').write_text(json.dumps(reports,indent=2),encoding='utf-8');print(json.dumps({'out':str(OUT),'results':reports}))
finally:server.shutdown()
