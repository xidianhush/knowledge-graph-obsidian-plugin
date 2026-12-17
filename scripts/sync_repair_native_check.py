"""Windows Phase 3 / Phase 6 regression. Only a new synthetic vault and a private profile.
Usage: python scripts/sync_repair_native_check.py [--control | --phase6] [--natural] [--exchange NAME [--conflict]]
--readiness seeds with 44e62177, upgrades to f96da196, then tests a clean
rollback and re-upgrade. With --phase6 --exchange it replays on f96da196 only.
Requires Playwright, installed Obsidian and the corresponding local candidate zip.
"""
from pathlib import Path
import argparse,hashlib,json,os,re,shutil,socket,subprocess,tempfile,time,zipfile
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--control',action='store_true',help='require the old interruption to reproduce')
parser.add_argument('--phase6',action='store_true',help='use the pinned Phase 6 candidate in a new isolated profile')
parser.add_argument('--readiness',action='store_true',help='run the pinned geometry candidate on synthetic upgrade or peer history')
parser.add_argument('--conflict',action='store_true',help='create a concurrent PC edit before importing the iPad branch')
parser.add_argument('--exchange',help='Phase 6 verified synthetic exchange filename')
parser.add_argument('--natural',action='store_true',help='do not delay publication readback')
parser.add_argument('--exe',type=Path,default=Path('D:/Obsidian/Obsidian.exe'))
opt=parser.parse_args()
if opt.readiness and (opt.control or opt.phase6!=bool(opt.exchange)):
 parser.error('--readiness requires either no control/phase flags or --phase6 with an exchange')
if opt.conflict and not opt.exchange:parser.error('--conflict requires --phase6 --exchange')
if not __debug__ or (opt.control and (opt.natural or opt.phase6)):
 raise SystemExit('Assertions required. Run the control with delayed readback.')
ROOT=Path(__file__).resolve().parents[1]
base=ROOT/'.local/phase3'
expected={
 'main.js':('44e62177057d1ecf80b1bfa19b44308f15a906a7879d69fbaf0d4be808308f02' if opt.control
            else '1f87d8847cea36bd401cb73070f9624668ec7415c6a12cf12ffddb7a306f7c00'),
 'manifest.json':'b715f736a1b48a400aad6a0d98a48a5003da8849cb1957d09da1df113c3adad1',
 'styles.css':'666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26',
}
if opt.phase6:
 base=ROOT/'.local/phase6'
 base.mkdir(parents=True,exist_ok=True)
 expected['main.js']='ec38126c10280a1333f755df5791fd1a6eadea93a3a694e1ca3d4e2768bf147a'
geometry='f96da1964f4f742e662f9d0ab65e96f4ce36a9f281e65ec0127605b14c1f8c7e'
previous='44e62177057d1ecf80b1bfa19b44308f15a906a7879d69fbaf0d4be808308f02'
if opt.readiness:expected['main.js']=geometry
tag=expected['main.js'][:8]
OUT=Path(tempfile.mkdtemp(prefix='native-'+tag+'-',dir=base))
vault=OUT/('Phase6' if opt.phase6 else 'Phase3');profile=OUT/'profile';plugin=vault/'.obsidian/plugins/knowledge-graph-smoke'
print(OUT.name,flush=True)
plugin.mkdir(parents=True);profile.mkdir()
package=(ROOT/'.local/phase5' if opt.phase6 else base)/('Knowledge-Map-V2-PC-'+tag+'.zip')
if opt.readiness:
 package=ROOT/'.local/phase6-geometry/Knowledge-Map-PC-Geometry-f96da196.zip'
 assert hashlib.sha256(package.read_bytes()).hexdigest()=='5c883d5316323023c19543ec4dd38ddea4357a58ac812e023e27638a922fc939'
elif opt.phase6:
 assert hashlib.sha256(package.read_bytes()).hexdigest()=='cfffaeb60ffc83290a34c04600d9d7445e32d0bb238feb4deb8bbfb3fac1954b'
with zipfile.ZipFile(package) as z:
 assert sorted(z.namelist())==['main.js','manifest.json','styles.css']
 for name in z.namelist():(plugin/name).write_bytes(z.read(name))
digest=hashlib.sha256((plugin/'main.js').read_bytes()).hexdigest()
assert {f:hashlib.sha256((plugin/f).read_bytes()).hexdigest() for f in expected}==expected
assert json.loads((plugin/'manifest.json').read_bytes())['id']==plugin.name
upgrade=opt.readiness and not opt.exchange
if upgrade:
 # Old and new manifest versions are identical. Pin all three runtime files.
 with zipfile.ZipFile(base/'Knowledge-Map-V2-PC-44e62177.zip') as z:
  assert sorted(z.namelist())==sorted(expected)
  assert {n:hashlib.sha256(z.read(n)).hexdigest() for n in expected}=={**expected,'main.js':previous}
  scripts={previous:z.read('main.js'),geometry:(plugin/'main.js').read_bytes()}
 def switch(old,new):
  assert not browser and not owned_pid
  runtime=plugin/'main.js'
  assert runtime.read_bytes()==scripts[old]
  runtime.write_bytes(scripts[new])
  assert {n:hashlib.sha256((plugin/n).read_bytes()).hexdigest() for n in expected}=={**expected,'main.js':new}
 def restore_closed_pair():
  # Only the fresh synthetic pair owned by this run. Keep both originals offline.
  assert not browser and not owned_pid
  assert OUT.resolve().parent==(ROOT/'.local/phase3').resolve()
  assert OUT.name.startswith('native-f96da196-')
  root=Path('\\\\?\\'+str(OUT.resolve()))
  archive=root/'cold-copy'
  archive.mkdir()
  def inventory_of(directory):
   hashes={}
   for p in directory.rglob('*'):
    assert not p.lstat().st_file_attributes & 0x400, 'Unexpected reparse point'
    if p.is_file():hashes[p.relative_to(directory)]=hashlib.sha256(p.read_bytes()).digest()
   assert hashes
   return hashes
  for owned in (vault,profile):
   assert owned.parent==OUT and owned.name in ('Phase3','profile')
   assert owned.resolve()==OUT.resolve()/owned.name
   src=root/owned.name
   assert not src.lstat().st_file_attributes & 0x400
   dest=archive/owned.name
   manifest=inventory_of(src)
   src.rename(dest)
   shutil.copytree(dest,src)
   assert inventory_of(src)==manifest==inventory_of(dest)
   print('Restored offline',owned.name,len(manifest),'files',flush=True)
# Same nested branch and heading counts as the incident, no user files.
def outline():
 return ''.join('# '+title+'\n'+''.join(
  ('### ' if i==0 and j>=2 else '## ')+('Repeated' if i>=4 and j==0 else f'Child {i}-{j}')+'\n'
  for j in range(27 if i==0 else 22)) for i,title in enumerate('First Second Third Fourth Fifth Sixth'.split()))
for i in range(120):
 folder=f'Example/F{i%4}/S{i//4%5}' if i<114 else 'Projects/Extra'
 file=vault/folder/f'{i}.md';file.parent.mkdir(parents=True,exist_ok=True)
 count=5 if 2<=i<=6 else 28 if i<64 else 27 if i<114 else 31+(i<116)
 body='# First\nUnique paragraph\n# Second\n'+''.join(f'# H{j}\n' for j in range(count-2))
 if i==1:branch=file;body=outline()
 file.write_text(body,encoding='utf8')
for name,data in {'app.json':{'safeMode':False},'community-plugins.json':['knowledge-graph-smoke'],'core-plugins.json':[]}.items():(vault/'.obsidian'/name).write_text(json.dumps(data),encoding='utf-8')
if opt.exchange:
 import base64
 assert opt.phase6 and re.fullmatch(r'exchange-[0-9a-f]{16}\.json',opt.exchange)
 transfer=(base/opt.exchange).read_bytes()
 assert hashlib.sha256(transfer).hexdigest()[:16]==opt.exchange[9:25]
 exchange=json.loads(transfer)
 branch.write_text(outline().replace('# First\n','# Firsx\n'),encoding='utf8')
 decisions=[n for n in exchange['extra'] if json.loads(base64.b64decode(exchange['ops'][n]))['intent']=='resolution']
 if decisions:assert len(decisions)==1 and not opt.conflict
 def deliver(incoming,decision=False):
  for name,b64 in exchange['ops'].items():
   if (name in exchange['extra'])!=incoming or (name in decisions)!=decision:continue
   assert re.fullmatch(r'Knowledge Map Sync/(?:bootstrap-v1/[a-f0-9]{32}/|scoped-v1/[a-f0-9]{32}/ops/[a-f0-9]{32}\.)[a-f0-9]{64}\.[a-f0-9]{32}\.json',name)
   raw=base64.b64decode(b64,validate=True)
   assert hashlib.sha256(raw).hexdigest()==Path(name).name.split('.')[-3]
   dest=Path('\\\\?\\'+str(vault))/name
   dest.parent.mkdir(parents=True,exist_ok=True)
   with dest.open('xb') as handle:handle.write(raw)
 deliver(False)
else:
 (plugin/'data.json').write_text(json.dumps({'settings':{'autoUpdate':False,'language':'en'},'pipeline':{'config':{'include':['Example/**']}}}),encoding='utf-8')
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
  owned_pid=int(subprocess.check_output([ps,'-NoProfile','-Command','Start-Process -FilePath '+q(opt.exe)+' -ArgumentList @('+','.join(map(q,args))+') -WindowStyle Hidden -PassThru | Select-Object -ExpandProperty Id'],text=True).strip())
  for _ in range(100):
   try:browser=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}',timeout=700);break
   except Exception:time.sleep(.2)
  assert browser is not None,'isolated instance unavailable'
  for _ in range(100):
   page=next((p for c in browser.contexts for p in c.pages if p.url.startswith('app://')),None)
   if page:break
   time.sleep(.1)
  assert page is not None
  page.wait_for_function('!!window.app?.vault?.adapter',timeout=30000);assert Path(page.evaluate('app.vault.adapter.basePath')).resolve()==vault.resolve()
  actual_profile=page.evaluate("require('@electron/remote').app.getPath('userData')");actual_pid=page.evaluate("require('@electron/remote').process.pid")
  assert Path(actual_profile).resolve()==profile.resolve() and actual_pid==owned_pid
  owner_verified=True
  page.on('dialog',lambda d:d.dismiss())
  page.wait_for_function("!!app.plugins?.getPlugin('knowledge-graph-smoke')?.syncHost || /Trust.*enable|信任.*启用/i.test(document.body.innerText)",timeout=30000)
  trust=page.get_by_role('button',name=re.compile('Trust.*enable|信任.*启用',re.I))
  if trust.count():trust.first.click()
  page.wait_for_function("app.workspace.layoutReady && !!app.plugins?.getPlugin('knowledge-graph-smoke')?.syncHost",timeout=30000)
  page.evaluate("async()=>{window.P=app.plugins.getPlugin('knowledge-graph-smoke');if(!app.workspace.getLeavesOfType('knowledge-graph-vault-view').length)await P.openGraph('vault',true);}")
  page.wait_for_function("!!app.workspace.getLeavesOfType('knowledge-graph-vault-view')[0]?.view.graph?.renderer",timeout=30000)
  page.evaluate("()=>{window.V=app.workspace.getLeavesOfType('knowledge-graph-vault-view')[0].view;}")
  page.evaluate('P.syncHost.settled()')
  page.evaluate("window.H=P.syncHost;window.graph=()=>V.graph.renderer;void 0")
 def close():
  global browser,owned_pid,owner_verified
  if not owner_verified:
   return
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

 def settle():
  page.wait_for_timeout(1300)
  page.evaluate('H.settled()')
 def counts():
  return page.evaluate("['note','heading'].map(k=>graph().NODES.filter(n=>n.kind===k).length)")
 def inventory():
  result={}
  for path in (Path('\\\\?\\'+str(vault))/'Knowledge Map Sync/scoped-v1').glob('*/ops/*'):
   raw=path.read_bytes();item=json.loads(raw)
   assert path.name.split('.')[:2]==[item['id'],hashlib.sha256(raw).hexdigest()]
   assert item['id'] not in result,'duplicate operation'
   result[item['id']]=(path.name,item)
  return result
 def seed():
  connect()
  print('startup',counts(),flush=True)
  assert counts()==[114,3142]
  page.evaluate('H.startEasySync()')
  settle()
  page.wait_for_function('!!H.scopeState()?.accepted',timeout=25000)
  # Publish nine real layout groups with deterministic non-default coordinates.
  result=page.evaluate("""async()=>{
   const model=graph().layoutModel,nodes=graph().NODES;
   const data=H.store.snapshot();
   function rotate(group,theta){
    for(const point of group.points){
     const {x,y}=point;
     point.x=x*Math.cos(theta)-y*Math.sin(theta);
     point.y=x*Math.sin(theta)+y*Math.cos(theta);
    }
   }
   function edit(node){
    if(!node)throw Error('missing synthetic node');
    const key=model.groupKey(node.id), {identity,...g}=model.capture(key,true);
    rotate(g,.31);
    if(identity)data.structures[g.note]=identity;
    data.groups[key]=g;
    return key;
   }
   const folder=path=>nodes.find(n=>n.id==='Example/'+path);
   edit(folder('F0'));
   for(let i=0;i<4;i++){
    const k=edit(folder('F'+i+'/S0'));
    if(!i)window.k0=k;
    edit(nodes.find(n=>n.kind==='heading'&&n.path==='Example/F'+i+'/S0/'+i+'.md'&&n.title==='Second'));
   }
   window.rotate=rotate;
   data.revision++;
   return (await H.saveLayout(data)).kind;
  }""")
  assert result=='saved-draft',result
  settle()
  page.wait_for_function("Object.keys(H.scopeState().accepted.snapshot.groups).length===9",timeout=20000)
  record('Published nine synthetic groups')
  # Interrupt ONLY setup after a durable write. All hooks die on process exit.
  page.evaluate("""async()=>{
   const a=app.vault.adapter,write=a.writeBinary;
   H.resumePublication=async()=>({kind:'held',reason:'fixture'});
   a.writeBinary=async function(path,bytes){
    await write.call(this,path,bytes);
    if(path.includes('/scoped-v1/')){
     a.writeBinary=write;
     H.notifyGraphChange({event:'modify',path:'Example/F0/S0/0.md',folder:false});
    }
   };
   const data=structuredClone(H.scopeState().accepted.snapshot);
   rotate(data.groups[k0],.15);data.revision++;
   await H.saveLayout(data);await H.settled();
  }""")
  pending=page.evaluate("H.scopeState().pending")
  assert pending and pending['record']['kind']=='layout'
  assert len(pending['record']['operation']['changes'])==1
  assert inventory()[pending['id']][1]==pending['record']
  close()
  branch.write_text(outline().replace('# First\n','# Firsx\n'),encoding='utf8')
  record('Interrupted after write, exited and renamed one empty parent with 27 descendants')
  return pending
 try:
  if opt.exchange:
   def check_peer(key):
    target=exchange[key]
    page.wait_for_function('fp=>H.scopeState()?.accepted?.fingerprint===fp',arg=target['scopeFingerprint'],timeout=30000)
    settle()
    assert counts()==[120,3330]
    assert len(inventory())==target['records']
    assert page.evaluate('!H.scopeState().pending&&!H.scopeIntent()&&!H.state().session.localState?.layoutDraft')
    assert page.evaluate('H.scopeState().accepted.snapshot.groups')==target['layoutGroups']
    rendered=page.evaluate('Object.fromEntries(Object.keys(H.scopeState().accepted.snapshot.groups).map(k=>[k,graph().layoutModel.capture(k,true).points]))')
    for k,g in target['layoutGroups'].items():
     assert [p['id'] for p in g['points']]==[p['id'] for p in rendered[k]]
     assert all(abs(a[d]-b[d])<1e-8 for a,b in zip(g['points'],rendered[k]) for d in ['x','y'])
   connect()
   page.evaluate('H.startEasySync()')
   check_peer('original')
   record('PC accepted the original 5 records and 9 groups')
   if opt.conflict:
    assert len(exchange['changed'])==1
    group=exchange['changed'][0]
    result=page.evaluate("""async key=>{
     const s=structuredClone(H.scopeState().accepted.snapshot);
     const t=-.37;
     for(const p of s.groups[key].points){
      const {x,y}=p;
      p.x=x*Math.cos(t)-y*Math.sin(t);
      p.y=x*Math.sin(t)+y*Math.cos(t);
     }
     s.revision++;
     return (await H.saveLayout(s)).kind;
    }""",group)
    assert result=='saved-draft',result
    page.wait_for_function('H.scopeState().accepted.recordRefs.length===6')
    settle()
    local=page.evaluate('H.scopeState().accepted.snapshot.groups')
    remote=exchange['updated']['layoutGroups']
    assert local[group]!=remote[group] and len(inventory())==6
    record('PC made a different offline change to the same group')
   deliver(True)
   settle()
   page.evaluate('H.receive()')
   if opt.conflict:
    def review():
     settle()
     preview=page.evaluate("""async()=>{
      const r=await H.previewScope();
      return {kind:r.kind,type:r.scopeKind,choices:r.options?.map(o=>o.snapshot.groups),attention:H.state().attention?.kind};
     }""")
     print('Review',preview.get('kind'),preview.get('type'),preview.get('attention'),len(preview.get('choices',[])),flush=True)
     assert preview['kind']=='review' and preview['type']=='layout-review'
     assert preview['attention']=='conflict'
     choices=preview['choices']
     assert any(c.get(group)==local[group] for c in choices)
     assert any(c.get(group)==remote[group] for c in choices)
     assert page.evaluate('H.scopeState().accepted.snapshot.groups')==local
     assert len(inventory())==6+len(exchange['extra'])
    review()
    after=inventory()
    close()
    connect()
    page.evaluate('H.receive()')
    review()
    close()
    assert inventory()==after
    record('Two whole-group alternatives retained across restart, no automatic resolution')
    (OUT/'result.json').write_text(json.dumps(dict(passed=True,conflict=True,sha256=digest,exchange=opt.exchange,checks=checks,after=len(after)),indent=2),encoding='utf8')
    raise SystemExit(0)
   if decisions:
    def unresolved():
     settle()
     assert page.evaluate("H.state().attention?.kind")== 'conflict'
     assert page.evaluate("H.scopeState().accepted.snapshot.groups")==exchange['original']['layoutGroups']
     assert len(inventory())==exchange['updated']['records']-1
    unresolved()
    before=inventory()
    close()
    connect()
    page.evaluate('H.receive()')
    unresolved()
    assert inventory()==before
    record('Unresolved branches held on PC across restart, no implicit choice')
    deliver(True,decision=True)
    settle()
    page.evaluate('H.receive()')
    settle()
    assert all(inventory().get(k)==v for k,v in before.items())
    assert page.evaluate("H.state().attention?.kind!=='conflict'")
    record('Delivered only the iPad resolution, both original branches retained')
   check_peer('updated')
   record('iPad changes accepted and rendered on PC')
   after=inventory()
   if decisions:
    page.evaluate("""()=>{app.setting.open();app.setting.openTabById(P.manifest.id);
     app.setting.win.document.documentElement.dataset.phaseSix='owned'}""")
    ui=None
    for _ in range(80):
     ui=next((p for c in browser.contexts for p in c.pages if p.locator('html[data-phase-six=owned] .kg-settings').count()),None)
     if ui:break
     time.sleep(.15)
    assert ui,'settings unavailable'
    ui.set_default_timeout(20000)
    for selector in ['[data-easy-advanced]','[data-sync-group=recovery]']:
     section=ui.locator(selector)
     if not section.evaluate('el=>el.open'):section.locator('summary').first.click()
    compact=ui.locator('button[data-sync-action=compact]')
    assert compact.is_disabled()
    ui.locator('button[data-sync-action=backup]').click()
    ui.wait_for_selector('button[data-sync-action=compact]:enabled')
    compact.click()
    cancel=ui.locator('button[data-sync-cancel=true]')
    cancel.wait_for()
    warning=cancel.evaluate("el=>el.closest('.modal-content').innerText")
    assert '1.0.8' in warning and ('cannot replay' in warning or '无法重放' in warning)
    cancel.click()
    page.evaluate('app.setting.close();void 0')
    settle()
    assert inventory()==after
    record('Compaction gated by synthetic backup, downgrade warning visible, cancelled')
   close()
   connect()
   check_peer('updated')
   close()
   assert inventory()==after
   record('PC restart retained the received groups without duplicate records')
   (OUT/'result.json').write_text(json.dumps(dict(passed=True,sha256=digest,exchange=opt.exchange,checks=checks,after=len(after)),indent=2),encoding='utf8')
   raise SystemExit(0)
  if upgrade:switch(geometry,previous)
  pending=seed()
  before=inventory()
  if upgrade:
   switch(previous,geometry)
   record('Upgraded synthetic pending state from 44e62177 to f96da196')
  connect();settle()
  assert counts()==[114,3142]
  assert page.evaluate("H.scopeState().pending")==pending
  assert inventory()==before
  record('Pending layout survived the first full restart')

  # Only observe the real confirmation, never provide a fake result. Delay the
  # first read after writing to exercise the old 300ms coalescing window.
  page.evaluate("""delay=>{
   const a=app.vault.adapter,write=a.writeBinary,read=a.readBinary;
   const log=window.audit={confirm:[],writes:[],events:[],delay:0,preview:0,save:[],invoked:0};
   const save=P.saveGraphSettings;
   P.saveGraphSettings=async function(...args){
    log.invoked++;
    try{const r=await save.apply(this,args);log.save.push(r.kind);return r}
    catch(e){log.save.push(e.message);throw e}
   };
   const original=H.confirmPublication,preview=H.previewPublication;
   H.previewPublication=async function(...args){log.preview++;return preview.apply(this,args)};
   H.confirmPublication=async function(...args){
    const r=await original.apply(this,args);log.confirm.push(r.reason||r.kind);return r;
   };
   let armed=false;
   for(const event of ['create','modify'])app.vault.on(event,file=>{
    if(file.path.includes('/ops/')&&file.path.endsWith('.json'))log.events.push(event);
   });
   a.writeBinary=async function(path,...args){
    const r=await write.call(this,path,...args);
    if(path.includes('/scoped-v1/')){
     log.writes.push(path.split('/').pop());
     if(delay&&log.writes.length===1)armed=true;
    }
    return r;
   };
   if(delay)a.readBinary=async function(path,...args){
    if(armed&&path.includes('/scoped-v1/')){
     armed=false;log.delay++;await new Promise(done=>setTimeout(done,650));
    }
    return read.call(this,path,...args);
   };
  }""",not opt.natural)
  page.evaluate("""()=>{app.setting.open();app.setting.openTabById(P.manifest.id);
   app.setting.win.document.documentElement.dataset.phaseThree='owned'}""")
  ui=None
  for _ in range(80):
   ui=next((p for c in browser.contexts for p in c.pages if p.locator('html[data-phase-three=owned] .kg-settings').count()),None)
   if ui:break
   time.sleep(.15)
  assert ui,'settings unavailable'
  ui.set_default_timeout(25000)
  ui.locator('[data-scope-advanced] summary').first.click()
  field=ui.locator('[data-scope-advanced] textarea').first
  assert field.input_value().strip()=='Example/**',field.input_value()
  field.fill('Example/**\nProjects/**')
  save=ui.get_by_role('button',name='Save and apply',exact=True)
  save.click()
  confirm=ui.locator('button[data-sync-confirm=true]')
  confirm.wait_for()
  assert confirm.count()==1 and confirm.inner_text()=='Confirm'
  assert ui.get_by_text(re.compile(r'Proposed layout.*affected groups \(1\)')).count()==1
  assert inventory()==before
  assert page.evaluate("audit.writes.length===0 && audit.invoked===1")
  record('One Save and apply, one affected group, zero writes before consent')
  confirm.click()
  confirm.wait_for(state='detached')
  page.wait_for_function('audit.save.length>0',timeout=60000)
  assert save.is_enabled()
  settle()
  message=ui.locator('.kg-settings-message').first
  feedback=message.text_content()
  audit=page.evaluate("audit")
  after=inventory()
  print('outcome',feedback,audit['confirm'],audit['events'],audit['delay'],counts(),flush=True)
  assert audit['invoked']==1 and len(audit['save'])==1,audit['save']
  assert audit['preview']==1 and len(audit['confirm'])==1 and confirm.count()==0
  assert audit['delay']==int(not opt.natural)
  assert all(after.get(k)==v for k,v in before.items())
  added=[v for k,v in after.items() if k not in before]
  assert sorted(audit['writes'])==sorted(v[0] for v in added)
  kinds=sorted(v[1]['kind'] for v in added)
  if opt.control:
   assert audit['save']==['scoped-input-changed']
   assert audit['confirm']==['scoped-input-changed'] and 'scoped-input-changed' in feedback
   assert kinds==['layout'] and counts()==[114,3142]
   assert page.evaluate("!!H.scopeState().pending && !!H.scopeIntent()")
   record('Old build reproduced scoped-input-changed with repair written and scope held')
  else:
   assert audit['save']==['saved'],audit['save']
   assert audit['confirm']==['accepted'] and message.get_attribute('data-error')!='true'
   assert 'scoped-input-changed' not in feedback and kinds==['layout','scope'],kinds
   assert len(audit['events'])>=2
   repair=next(v[1] for v in added if v[1]['kind']=='layout')
   scope=next(v[1] for v in added if v[1]['kind']=='scope')
   assert pending['id'] in repair['parents'] and repair['id'] in scope['parents']
   record('Single confirmation accepted, exactly one repair followed by one scope')
   def verify():
    page.wait_for_function("graph()?.NODES.filter(n=>n.kind==='note').length===120",timeout=35000)
    settle()
    assert counts()==[120,3330]
    assert page.evaluate("!H.scopeState().pending && !H.scopeIntent() && !H.state().session.localState?.layoutDraft")
    assert page.evaluate("H.scopeState().accepted.contract.scope.include")==['Example/**','Projects/**']
    assert page.evaluate("P.savedData.pipeline.config.include")==['Example/**','Projects/**']
    assert page.evaluate("graph().NODES.filter(n=>n.kind==='note'&&n.path.startsWith('Projects/')).length")==6
    data=page.evaluate("H.scopeState().accepted.snapshot")
    groups=data['groups'];source=pending['proposal']['groups']
    assert len(groups)==9 and groups.keys()==source.keys()
    assert sum(g.get('structure')!=groups[k].get('structure') for k,g in source.items())==1
    rendered=page.evaluate("Object.fromEntries(Object.keys(H.scopeState().accepted.snapshot.groups).map(k=>[k,graph().layoutModel.capture(k,true).points]))")
    for k,g in groups.items():
     points=g['points']
     assert [(p['x'],p['y']) for p in points]==[(p['x'],p['y']) for p in source[k]['points']]
     assert [p['id'] for p in points]==[p['id'] for p in rendered[k]]
     assert all(abs(a[d]-b[d])<1e-8 for a,b in zip(points,rendered[k]) for d in ['x','y'])
    assert inventory()==after
    return data
   accepted=verify()
   record('120 notes, 3330 headings, 9 rendered layouts matched, no draft or pending operation')
   page.evaluate('app.setting.close();void 0')
   settle()
   close()
   assert inventory()==after
   connect();settle()
   assert verify()==accepted
   record('Cold restart preserved all nine groups and scope without any extra records')
   if upgrade:
    for old,new in [(geometry,previous),(previous,geometry)]:
     close()
     assert inventory()==after
     if old==previous:
      restore_closed_pair()
      connect();settle()
      assert verify()==accepted
      close()
      assert inventory()==after
      record('Offline vault and profile copy on 44e62177 reopened at original paths')
     switch(old,new)
     connect();settle()
     assert verify()==accepted
     record('Clean restart on '+new[:8]+' preserved scope, nine groups and history')
  close()
  assert inventory()==after
  result=dict(passed=True,checks=checks,sha256=digest,version=asar.stem,delayedReads=audit['delay'],
              save=audit['save'],confirm=audit['confirm'],events=audit['events'],before=len(before),after=len(after),added=kinds)
  (OUT/'result.json').write_text(json.dumps(result,indent=2),encoding='utf8')
  print('PASS',tag,flush=True)
 finally:
  if browser or owned_pid:close()
