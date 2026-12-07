"""Production HUD with trusted Chrome touch input; not native iPad timing."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading,json,hashlib,argparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,default=ROOT/'.local/evidence/tap-feedback-20261201');OUT=parser.parse_args().out;OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript'}
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
checks=[];samples=[]
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':1200,'height':900},has_touch=True,device_scale_factor=2)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate(r'''async()=>{
      const mod=await import('/browser.mjs'),pipeline=await import('/pipeline.mjs');
      const originalSetTimeout=window.setTimeout.bind(window),originalClearTimeout=window.clearTimeout.bind(window);window.detailGates=new Map();let gateId=0;
      window.setTimeout=(fn,delay,...args)=>{if(delay===400){const id=--gateId;detailGates.set(id,()=>fn(...args));return id;}return originalSetTimeout(fn,delay,...args);};
      window.clearTimeout=id=>detailGates.has(id)?detailGates.delete(id):originalClearTimeout(id);
      window.flushDetails=()=>{const jobs=[...detailGates.values()];detailGates.clear();for(const fn of jobs)fn();};
      window.mountScene=()=>{
        window.session?.dispose();if(window.afterUp)window.removeEventListener('pointerup',afterUp);detailGates.clear();document.body.innerHTML='<div id="host" data-kg-platform="ios" style="position:fixed;inset:0"></div>';
        const files=[{path:'Demo/Left/A.md',text:'[[B]]\n# Parent\n## Child'},{path:'Demo/Right/B.md',text:'# Other\nBody'}];
        window.payload=pipeline.buildGraph({files,config:{include:['**']}});
        window.session=mod.mountGraph(document.getElementById('host'),payload);window.R=session.graph.renderer;window.cv=session.host.shadowRoot.getElementById('cv');window.sidebar=session.host.shadowRoot.getElementById('sidebar');
        window.records=[];window.detailTimes=[];window.releaseAt=null;
        cv.addEventListener('pointerup',e=>{if(e.pointerType==='touch')releaseAt=performance.now();},{capture:true});
        window.afterUp=e=>{if(e.pointerType!=='touch'||!e.composedPath().includes(cv))return;const at=releaseAt;records.push({phase:'release',at,selected:R.selected,sidebar:sidebar.classList.contains('open'),camera:{...R.camera},handlerDelayMs:performance.now()-at});requestAnimationFrame(()=>records.push({phase:'frame',selected:R.selected,sidebar:sidebar.classList.contains('open'),camera:{...R.camera},focusEdges:R.stats.focusEdges,releaseToDrawObserverMs:performance.now()-at}));};window.addEventListener('pointerup',afterUp);
        window.sidebarObserver?.disconnect();window.sidebarObserver=new MutationObserver(()=>{if(sidebar.classList.contains('open'))detailTimes.push(performance.now()-releaseAt);});sidebarObserver.observe(sidebar,{attributes:true,attributeFilter:['class']});
      };mountScene();
      window.pointFor=id=>{const n=R.byId.get(id),b=cv.getBoundingClientRect(),offsets=[[0,0],...Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8)*.85,Math.sin(i*Math.PI/8)*.85])];for(const [dx,dy] of offsets){const x=(n.x+dx*n.r)*R.camera.zoom+R.camera.panX,y=(n.y+dy*n.r)*R.camera.zoom+R.camera.panY;if(x>0&&x<b.width&&y>100&&y<b.height-60&&R.hitTest(x,y)?.id===id)return {x:b.left+x,y:b.top+y};}throw Error('No hittable point for '+id);};
    }''')
    # First sample: select the note's visible rim, avoiding its nested headings.
    page.evaluate("window.target=R.NODES.find(n=>n.kind==='note'&&n.path.endsWith('/A.md')).id;R.focusOn(target,1.25,0)")
    page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    at=page.evaluate('pointFor(target)');before=page.evaluate('({...R.camera})')
    page.touchscreen.tap(at['x'],at['y']);page.wait_for_function("records.some(x=>x.phase==='frame')")
    records=page.evaluate('records');first=next(x for x in records if x['phase']=='release');frame=next(x for x in records if x['phase']=='frame')
    target=page.evaluate('target');print(json.dumps({'target':target,'releaseSample':first,'frameSample':frame,'currentSelected':page.evaluate('R.selected')}),flush=True);assert first['selected']==target and frame['selected']==target
    assert not first['sidebar'] and not frame['sidebar'],'details must not move the first-tap canvas'
    assert first['camera']==before and frame['camera']==before
    assert frame['focusEdges']>0,'related edges must be drawn before details'
    samples.append({'handlerDelayMs':first['handlerDelayMs'],'releaseToDrawObserverMs':frame['releaseToDrawObserverMs']});checks.append('trusted tap: selection and related edges drawn before details, camera stable')
    assert page.evaluate('detailGates.size===1');page.evaluate('flushDetails()');page.wait_for_function('detailTimes.length>0');checks.append('details open only when the held 400ms timer is released')
    page.screenshot(path=str(OUT/'touch-note-selected.png'))
    for kind in ['folder','note','heading']:
        page.evaluate('mountScene()')
        page.evaluate("kind=>{window.target=R.NODES.find(n=>n.kind===kind&&(kind!=='folder'||n.depth===2)).id;R.focusOn(target,1.25,0);R.tweenTo({...R.camera,panX:R.camera.panX-45},0);}",kind)
        page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        at=page.evaluate('pointFor(target)');page.evaluate('window.cameraBefore={...R.camera}')
        page.touchscreen.tap(at['x'],at['y'])
        assert page.evaluate('records[0].selected===target&&!records[0].sidebar&&JSON.stringify(R.camera)===JSON.stringify(cameraBefore)')
        assert page.evaluate('([x,y])=>{const b=cv.getBoundingClientRect();return R.hitTest(x-b.left,y-b.top)?.id===target}',[at['x'],at['y']]),'selection rendering must preserve second-tap hit'
        page.touchscreen.tap(at['x'],at['y']);page.wait_for_function('records.filter(x=>x.phase==="release").length===2')
        assert page.evaluate('records.filter(x=>x.phase==="release")[1].at-records[0].at<400'),'test input missed double-tap window'
        assert page.evaluate('R.selected===target&&sidebar.classList.contains("open")')
        page.wait_for_function('Math.abs(R.camera.panX-cameraBefore.panX)>1e-6||Math.abs(R.camera.panY-cameraBefore.panY)>1e-6||Math.abs(R.camera.zoom-cameraBefore.zoom)>1e-6')
        checks.append(kind+': double tap keeps original target and focuses with no first-tap canvas shift')
    page.evaluate('mountScene()')
    page.evaluate("window.target=R.NODES.find(n=>n.kind==='note'&&n.path.endsWith('/B.md')).id;R.focusOn(target,1.25,0)")
    page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    at=page.evaluate('pointFor(target)');page.touchscreen.tap(at['x'],at['y']);page.evaluate('flushDetails()')
    assert page.evaluate("sidebar.querySelector('h2').textContent==='B'")
    page.evaluate("window.target=R.NODES.find(n=>n.kind==='note'&&n.path.endsWith('/A.md')).id;R.focusOn(target,1.25,0)")
    page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    at=page.evaluate('pointFor(target)');page.touchscreen.tap(at['x'],at['y']);assert page.evaluate('R.selected===target')
    page.evaluate("window.dispatchEvent(new Event('blur'));flushDetails()")
    assert page.evaluate("R.byId.get(R.selected).label==='B'&&sidebar.querySelector('h2').textContent==='B'")
    checks.append('canceling an unconfirmed tap restores the same selection as the actual open sidebar')
    assert not errors,errors
    report={'checks':checks,'samples':samples,'errors':errors,'mainSha256':hashlib.sha256((ROOT/'dist/main.js').read_bytes()).hexdigest(),'scope':'Headless Chrome trusted touch and production HUD; only 400ms detail timers are explicitly held/released to avoid wall-clock flakes. Samples observe this desktop browser software, not physical display or iPad timing.'}
    (OUT/'browser.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report),flush=True);browser.close()
finally:server.shutdown();server.server_close()
