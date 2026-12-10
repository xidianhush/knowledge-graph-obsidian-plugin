"""Owned Windows Obsidian profile only; controlled write invalidation, pending review and normal process reopen.
Run after npm run build. No daily profile, other worktree, iPad or provider access.
"""
from pathlib import Path
import os,json,shutil,socket,subprocess,tempfile,time,re
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];(ROOT/'.local/hotfix-105').mkdir(parents=True,exist_ok=True);OUT=Path(tempfile.mkdtemp(prefix='native-',dir=ROOT/'.local/hotfix-105'));vault=OUT/'KM Scope Pending PC';profile=OUT/'profile';plugin=vault/'.obsidian/plugins/knowledge-graph-smoke'
plugin.mkdir(parents=True);profile.mkdir()
for folder in ['Synthetic','Projects']:(vault/folder).mkdir()
for name in ['A','B']:(vault/'Synthetic'/(name+'.md')).write_text('# First\nSynthetic body\n# Second\nSynthetic body\n',encoding='utf-8')
(vault/'Projects/P.md').write_text('# Project\nSynthetic project\n',encoding='utf-8')
for name,data in {'app.json':{'safeMode':False},'community-plugins.json':['knowledge-graph-smoke'],'core-plugins.json':[]}.items():(vault/'.obsidian'/name).write_text(json.dumps(data),encoding='utf-8')
for name in ['main.js','manifest.json','styles.css']:shutil.copyfile(ROOT/'dist'/name,plugin/name)
(plugin/'data.json').write_text(json.dumps({'settings':{'autoUpdate':False,'language':'en'},'pipeline':{'config':{'include':['Synthetic/**']}}}),encoding='utf-8')
asar=max((Path(os.environ['APPDATA'])/'obsidian').glob('obsidian-*.asar'),key=lambda p:tuple(map(int,p.stem.removeprefix('obsidian-').split('.'))));shutil.copyfile(asar,profile/asar.name)
(profile/'obsidian.json').write_text(json.dumps({'vaults':{os.urandom(8).hex():{'path':str(vault),'ts':int(time.time()*1000),'open':True}},'updateDisabled':True}),encoding='utf-8')
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
ps=str(Path(os.environ['WINDIR'])/'System32/WindowsPowerShell/v1.0/powershell.exe');q=lambda s:"'"+str(s).replace("'","''")+"'"
checks=[];browser=None;owned_pid=None;owner_verified=False
with sync_playwright() as pw:
 def connect():
  global browser,page,owned_pid,owner_verified
  owner_verified=False
  args=['--user-data-dir="'+str(profile)+'"','--remote-debugging-port='+str(port),'--remote-debugging-address=127.0.0.1']
  owned_pid=int(subprocess.check_output([ps,'-NoProfile','-Command','Start-Process -FilePath '+q('D:/Obsidian/Obsidian.exe')+' -ArgumentList @('+','.join(map(q,args))+') -WindowStyle Hidden -PassThru | Select-Object -ExpandProperty Id'],text=True).strip())
  for _ in range(100):
   try:browser=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}',timeout=700);break
   except Exception:time.sleep(.2)
  page=next(p for c in browser.contexts for p in c.pages if p.url.startswith('app://'))
  page.on('dialog',lambda d:d.dismiss());page.wait_for_function('!!window.app?.vault?.adapter',timeout=30000);assert Path(page.evaluate('app.vault.adapter.basePath')).resolve()==vault.resolve()
  actual_profile=page.evaluate("require('@electron/remote').app.getPath('userData')");actual_pid=page.evaluate("require('@electron/remote').process.pid")
  assert Path(actual_profile).resolve()==profile.resolve() and actual_pid==owned_pid
  owner_verified=True
  page.wait_for_function("!!app.plugins?.getPlugin('knowledge-graph-smoke')?.syncHost || /Trust.*enable|信任.*启用/i.test(document.body.innerText)",timeout=30000)
  trust=page.get_by_role('button',name=re.compile('Trust.*enable|信任.*启用',re.I))
  if trust.count():trust.first.click()
  page.wait_for_function("app.workspace.layoutReady && !!app.plugins?.getPlugin('knowledge-graph-smoke')?.syncHost",timeout=30000)
  page.evaluate("async()=>{window.P=app.plugins.getPlugin('knowledge-graph-smoke');if(!app.workspace.getLeavesOfType('knowledge-graph-vault-view').length)await P.openGraph('vault',true);}")
  page.wait_for_function("!!app.workspace.getLeavesOfType('knowledge-graph-vault-view')[0]?.view.graph?.renderer",timeout=30000)
  page.evaluate("()=>{window.V=app.workspace.getLeavesOfType('knowledge-graph-vault-view')[0].view;window.R=V.graph.renderer;}")
  page.evaluate('P.syncHost.settled()')
 def close():
  global browser,owned_pid,owner_verified
  if browser and not owner_verified:
   browser.close();browser=None;owned_pid=None;return
  if browser:
   try:page.evaluate("require('@electron/remote').app.quit()")
   except Exception as e:
    if 'closed' not in str(e).lower():raise
   try:browser.close()
   except Exception:pass
   browser=None
  if owned_pid:
   for _ in range(100):
    with socket.socket() as probe:closed=probe.connect_ex(('127.0.0.1',port))!=0
    if closed:break
    time.sleep(.1)
   assert closed,'Owned process endpoint still live'
   for _ in range(50):
    alive=subprocess.run([ps,'-NoProfile','-Command',f'Get-Process -Id {owned_pid} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id'],capture_output=True,text=True).stdout.strip()
    if not alive:break
    time.sleep(.1)
   assert not alive,'Owned Electron main process still live'
   owned_pid=None;owner_verified=False
 def record(s):checks.append(s);print(s,flush=True)
 try:
  connect();page.evaluate('P.syncHost.startEasySync()');page.wait_for_timeout(1500);page.evaluate('P.syncHost.settled()');page.evaluate("()=>{window.V=app.workspace.getLeavesOfType('knowledge-graph-vault-view')[0].view;window.R=V.graph.renderer;}")
  result=page.evaluate("""async()=>{const key=R.layoutModel.groupKey(R.NODES.find(n=>n.kind==='note').id),record=R.layoutModel.capture(key,true);record.points[0].x+=.01;await P.layoutStore.command({},'edit',key,record);await P.syncHost.settled();return P.syncHost.scopeState();}""")
  assert result['accepted'] and len(result['accepted']['snapshot']['groups'])>0;original_points={k:v['points'] for k,v in result['accepted']['snapshot']['groups'].items()};record('Real Windows host published a synthetic manual layout')
  # Invalidate one scoped write during readback, retaining its durable intent.
  page.evaluate("""()=>{P.syncHost.resumePublication=async()=>({kind:'held',reason:'owned-test-interruption'});const a=app.vault.adapter,original=a.writeBinary;a.writeBinary=async function(path,bytes){await original.call(this,path,bytes);if(path.includes('/scoped-v1/')){a.writeBinary=original;P.syncHost.notifyGraphChange({event:'modify',path:'Synthetic/A.md',folder:false});}};}""")
  page.evaluate("""async text=>{await app.vault.adapter.write('Synthetic/A.md',text);P.syncHost.notifyGraphChange({event:'modify',path:'Synthetic/A.md',folder:false});await V.rebuild();await P.syncHost.settled();}""", '# First\nSynthetic body\n# Second\nSynthetic body\n# Third\n')
  pending=page.evaluate('P.syncHost.scopeState().pending');assert pending and pending['record']['kind']=='layout';record('Interrupted structural write retained a real native pending layout')
  result=page.evaluate("""async()=>{const d=structuredClone(P.savedData);d.pipeline.config.include=['Synthetic/**','Projects/**'];return await P.syncHost.saveSettings({settings:d.settings,pipeline:d.pipeline});}""")
  assert result['kind']=='held' and result['reason']=='publication-review-required',result
  assert page.evaluate('P.syncHost.state().status')=='ready';assert page.evaluate('P.syncHost.scopeState().pending')==pending;record('Native range save is held without entering recovery or changing pending')
  close();connect();page.wait_for_function('!!P.syncHost.scopeState()?.accepted',timeout=30000);assert page.evaluate('P.syncHost.scopeState().pending')==pending;record('Full Windows process reopen retained the identical pending operation')
  result=page.evaluate("""async()=>{const h=P.syncHost,r=await h.previewPublication();return h.confirmPublication(r.token);}""")
  assert result['kind'] in ['accepted','accepted-deferred','noop'],result
  result=page.evaluate("""async()=>{const d=structuredClone(P.savedData);d.pipeline.config.include=['Synthetic/**','Projects/**'];return P.saveGraphSettings(d);}""")
  assert result['kind']=='saved',result
  page.wait_for_function("P.syncHost.scopeState().accepted.contract.scope.include.includes('Projects/**')")
  expected=page.evaluate('P.syncHost.scopeState().accepted.snapshot');assert {k:v['points'] for k,v in expected['groups'].items()}==original_points,'original manual points survive structure and scope changes';close();connect();page.wait_for_function('!!P.syncHost.scopeState()?.accepted',timeout=30000)
  assert page.evaluate('P.syncHost.scopeState().accepted.snapshot')==expected
  assert page.evaluate("P.syncHost.scopeState().accepted.contract.scope.include.includes('Projects/**')")
  record('Projects range and accepted manual layout survive full process reopen')
  (OUT/'result.json').write_text(json.dumps({'passed':True,'checks':checks,'vault':str(vault),'runtimeSha256':__import__('hashlib').sha256((plugin/'main.js').read_bytes()).hexdigest()},indent=2),encoding='utf-8');print(json.dumps({'passed':True,'out':str(OUT)}),flush=True)
 finally:
  if browser or owned_pid:
   try:close()
   except Exception:pass
