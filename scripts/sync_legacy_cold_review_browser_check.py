"""Old local layout survives first shared-scope review and cold plugin reload."""
from pathlib import Path
import json,threading,tempfile
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'.local/legacy-cold-review';BASE.mkdir(parents=True,exist_ok=True)
OUT=Path(tempfile.mkdtemp(dir=BASE))
fixture=(ROOT/'scripts/sync-scope-entry-fixture.mjs').read_text(encoding='utf-8')
fixture=fixture[:fixture.index('const apps={pc:')]
fixture=fixture.replace(' const pick=p=>'," localFiles.set(manifest.dir+'/data.json',new TextEncoder().encode(sessionStorage.getItem('legacy-source')??'null').buffer);\n const pick=p=>")
fixture+=r"""
const {buildGraph}=await import('/dist/pipeline.mjs'),{createLayoutModel,createLayoutEditor,createLayoutStore}=await import('/dist/graph-core.mjs');
if(!sessionStorage.getItem('legacy-source')){
 const app=makeApp('pc'),pc=new ActualPlugin(app,manifest);await pc.onload();await pc.openGraph('vault',true);await ready(()=>app.leaves[0]?.view.contentEl.dataset.smokeReady==='true');await pc.syncHost.startEasySync();await pc.syncHost.settled();
 const old=structuredClone(pc.savedData),graph=buildGraph({files:initialNotes.map(([path,text])=>({path,text})),config:old.pipeline.config}),model=createLayoutModel(graph.nodes,graph.meta.layout_root_radius),editor=createLayoutEditor(graph.nodes,graph.meta.layout_root_radius),node=graph.nodes.find(n=>n.kind==='heading'&&n.path==='Synthetic/A.md');
 editor.begin(node.id);editor.move(node.x+40,node.y+20);editor.commit();const group=model.groupKey(node.id),record=model.capture(group),store=createLayoutStore(null,async()=>{}),owner={};store.acquire(owner);await store.command(owner,'edit',group,record);store.release(owner);old.layoutOverrides=store.snapshot();old.legacySyntheticUnknown={keep:42};
 sessionStorage.setItem('legacy-source',JSON.stringify(old));sessionStorage.setItem('legacy-groups',JSON.stringify(old.layoutOverrides.groups));
 const draft=structuredClone(pc.savedData);draft.pipeline.config.exclude_rules=[{kind:'note',path:'Synthetic/B.md'}];await pc.saveGraphSettings(draft);await pc.syncHost.settled();
 sessionStorage.setItem('legacy-shared',JSON.stringify([...sharedFiles].map(([p,b])=>[p,[...new Uint8Array(b)]])));pc.onunload();await pc.unifiedClose?.();
}else for(const [p,bytes]of JSON.parse(sessionStorage.getItem('legacy-shared'))){sharedFiles.set(p,new Uint8Array(bytes).buffer);let d='';for(const x of p.split('/').slice(0,-1)){d=d?d+'/'+x:x;sharedFolders.add(d);}}
const app=makeApp('mobile',{echoSettings:true}),v2Mode=new URLSearchParams(location.search).has('v2');let v2Info;
if(v2Mode){sharedFiles.clear();sharedFolders.clear();await app.vault.adapter.write(manifest.dir+'/data.json','{}');const {packSchema3Operation}=await import('/src/sync/wire-prototype.mjs'),vault='a'.repeat(32),id='1'.repeat(32),root='Knowledge Map Sync/v2/'+vault+'/ops';for(const d of ['Knowledge Map Sync','Knowledge Map Sync/v2','Knowledge Map Sync/v2/'+vault,root])sharedFolders.add(d);const op=packSchema3Operation({vault,id,parents:[],changes:[{group:Object.keys(JSON.parse(sessionStorage.getItem('legacy-source')).layoutOverrides.groups)[0],value:null}]});sharedFiles.set(root+'/'+id+'.json',new TextEncoder().encode(JSON.stringify(op)).buffer);v2Info={packSchema3Operation,vault,id,root};}
const p=new ActualPlugin(app,manifest);await p.onload();
window.qa={faults,async runV2(){await p.openGraph('vault',true);await ready(()=>app.leaves[0]?.view.contentEl.dataset.smokeReady==='true');const h=p.syncHost,s=await h.previewSelection({action:'join',vault:v2Info.vault,transport:'v2'});const chosen=await h.confirmSelection(s.token),j=await h.previewJoin(),joined=await h.confirmJoin(j.token,'shared');const snapshot=JSON.parse(sessionStorage.getItem('legacy-source')).layoutOverrides,id='2'.repeat(32),op=v2Info.packSchema3Operation({vault:v2Info.vault,id,parents:[v2Info.id],changes:Object.entries(snapshot.groups).map(([group,record])=>({group,value:{schemaVersion:3,record,structures:record.note?{[record.note]:snapshot.structures[record.note]}:{}}}))}),path=v2Info.root+'/'+id+'.json';await app.vault.adapter.writeBinary(path,new TextEncoder().encode(JSON.stringify(op)).buffer);await wait(2200);await h.settled();return {selection:s,chosen,join:j,joined,report:await h.diagnostics(),scopeState:h.scopeState(),expected:snapshot.groups};},async run(){await p.openGraph('vault',true);await ready(()=>app.leaves[0]?.view.contentEl.dataset.smokeReady==='true');await p.syncHost.startEasySync();await wait(1500);await p.syncHost.settled();return {report:await p.syncHost.diagnostics(),review:await p.syncHost.previewScope(),expected:JSON.parse(sessionStorage.getItem('legacy-groups')),shared:[...sharedFiles].map(([path,b])=>[path,[...new Uint8Array(b)]])};},async close(){sessionStorage.setItem('legacy-source',await app.vault.adapter.read(manifest.dir+'/data.json'));p.onunload();await p.unifiedClose?.();}};window.ready=true;
"""
source=(ROOT/'scripts/sync_scope_entry_browser_check.py').read_text(encoding='utf-8');exec(source[source.index('HTML = '):source.index('\nreports = []')])
original=Handler.do_GET
def serve(self):
 if self.path.split('?')[0]=='/scripts/sync-scope-entry-fixture.mjs':
  self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(fixture.encode())
 else:original(self)
Handler.do_GET=serve
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True);results=[]
  for mobile in [False,True]:
   context=browser.new_context(viewport={'width':1400,'height':1100});page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/?mobile={str(mobile).lower()}');page.wait_for_function('window.ready');first=page.evaluate('qa.run()');assert first['report']['view']['groups']==first['expected'];page.evaluate('qa.close()')
   page.reload();page.wait_for_function('window.ready');cold=page.evaluate('qa.run()');(OUT/f'cold-{mobile}.json').write_text(json.dumps(cold,indent=2),encoding='utf-8');page.screenshot(path=str(OUT/f'cold-{mobile}.png'))
   assert cold['report']['view']['groups']==first['expected'],'cold review must preserve saved local geometry'
   assert cold['report']['scope']['accepted'] is None and cold['report']['outcome']['reason']=='local-work-review',cold
   assert any(o['id']=='local' and o['snapshot']['groups']==first['expected'] for o in cold['review']['options']),cold['review']
   assert cold['shared']==first['shared'];assert not errors and not page.evaluate('qa.faults'),errors
   results.append({'mobileMode':mobile,'coldGeometryPreserved':True,'localOptionPreserved':True,'sharedScopeUnaccepted':True,'noSharedWrite':True});page.evaluate('qa.close()');context.close()
  context=browser.new_context(viewport={'width':1400,'height':1100});page=context.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/?mobile=false&v2=true');page.wait_for_function('window.ready');v2=page.evaluate('qa.runV2()');(OUT/'v2.json').write_text(json.dumps(v2,indent=2),encoding='utf-8');assert v2['scopeState'] is None;assert v2['report']['view']['groups']==v2['expected'],'v2 must still automatically receive new legacy history';assert len(v2['report']['accepted']['appliedIds'])==2,v2['report'];assert not page.evaluate('qa.faults');results.append({'v2ReadOnlyAutomaticReceive':True});page.evaluate('qa.close()');context.close();browser.close()
 print(json.dumps({'out':str(OUT),'results':results}))
finally:server.shutdown()
