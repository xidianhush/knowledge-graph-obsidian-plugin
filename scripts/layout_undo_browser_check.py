"""Production HUD mouse drag and Undo/Redo in an isolated synthetic page."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading, json, hashlib, argparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,default=ROOT/'.local/evidence/post1-undo');OUT=parser.parse_args().out;OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript'}
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1400,'height':900})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate(r'''async()=>{
      document.body.innerHTML='<div id="host" style="position:fixed;inset:0"></div>';
      const {mountGraph}=await import('/browser.mjs'),{buildGraph}=await import('/pipeline.mjs'),{createLayoutStore}=await import('/graph-core.mjs');
      const files=['Engineering','Physics','Chemistry'].flatMap(folder=>Array.from({length:4},(_,i)=>({path:`Synthetic/${folder}/Note${i}.md`,text:'# One\n## Child\nBody\n# Two\nBody'})));
      window.payload=buildGraph({files,config:{include:['**']}});
      window.store=createLayoutStore(null,async value=>{window.disk=structuredClone(value)});
      window.session=mountGraph(document.getElementById('host'),payload,{layoutStore:store});
      window.R=session.graph.renderer;window.cv=session.host.shadowRoot.getElementById('cv');
      window.positions=()=>R.NODES.map(n=>[n.id,n.x,n.y]);
      window.near=(a,b)=>a.length===b.length&&a.every((n,i)=>n[0]===b[i][0]&&Math.hypot(n[1]-b[i][1],n[2]-b[i][2])<1e-7);
    }''')
    page.locator('#layout-mode').click()
    page.evaluate("window.H=R.NODES.find(n=>n.kind==='folder'&&n.id==='Synthetic/Engineering');R.selected=H.id;R.focusOn(H.id,1.25,0);window.before=positions()")
    page.wait_for_timeout(200)
    at=page.evaluate('()=>{const b=cv.getBoundingClientRect(),h=R.editHandle();return{x:b.left+h.x,y:b.top+h.y}}')
    page.mouse.move(at['x'],at['y']);page.mouse.down();page.mouse.move(at['x']+45,at['y']+25,steps=16);page.mouse.up()
    page.evaluate('store.settled()')
    print(json.dumps(page.evaluate("({moved:!near(before,positions()),state:store.state(),status:session.host.shadowRoot.getElementById('layout-status').textContent})")),flush=True)
    assert page.evaluate('!near(before,positions())'),'drag must change geometry'
    page.evaluate('window.after=positions()')
    # Match sync wire serialization: keys are sorted, array order is preserved.
    page.evaluate(r'''()=>{
      window.sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
      window.echo=()=>{const guard=store.reserveExternal(v=>v);if(!guard)throw Error('store busy');try{return guard.apply(sorted(store.snapshot()));}finally{guard.release();}};
    }''')
    assert page.evaluate('echo()===false'),'same saved layout must be a no-op'

    assert page.locator('#layout-undo').is_enabled(),'saved drag must enable Undo'
    page.locator('#layout-undo').click();page.evaluate('store.settled()')
    assert page.evaluate('near(before,positions())'),'Undo button must restore all positions'
    assert page.evaluate('echo()===false'),'echo after Undo must preserve Redo'
    page.locator('#layout-redo').click();page.evaluate('store.settled()')
    assert page.evaluate('near(after,positions())'),'Redo button must restore the drag'
    assert not errors,errors
    page.screenshot(path=str(OUT/'folder-undo-redo.png'))
    report={'passed':True,'checks':['folder drag changes geometry','save completes','same-layout sync echo preserves Undo','Undo restores all coordinates','echo preserves Redo','Redo restores all coordinates','no browser errors'],
            'errors':errors,'mainSha256':hashlib.sha256((ROOT/'dist/main.js').read_bytes()).hexdigest(),
            'scope':'Synthetic production HUD and store in headless Chrome; no native Obsidian or device transfer'}
    (OUT/'browser-result.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report),flush=True)
    browser.close()
finally:server.shutdown();server.server_close()
