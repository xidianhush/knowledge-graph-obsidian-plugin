import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {GraphCore} from '../dist/graph-core.mjs';
import {buildGraph} from '../dist/pipeline.mjs';
const checks=[],timings=[];
function fixture({touch=true,edit=false,preview=false}={}){
 let now=0,seq=0,r;const jobs=new Map(),canvasEvents=new Map(),globalEvents=new Map(),details=[],frames=[],previews=[];
 const noop=()=>{},context=new Proxy({measureText:()=>({width:20}),createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop});
 const canvas={getContext:()=>context,style:{},clientWidth:640,clientHeight:480,getBoundingClientRect:()=>({left:0,top:0,width:640,height:480})};
 const register=map=>(type,fn)=>{const list=map.get(type)||[];list.push(fn);map.set(type,list);return()=>list.splice(list.indexOf(fn),1);};
 const schedule=(fn,delay)=>{const id=++seq;jobs.set(id,{fn,at:now+delay});return id;};
 const platform={touch,metrics:()=>({width:640,height:480,dpr:1}),now:()=>now,setTimer:schedule,clearTimer:id=>jobs.delete(id),requestFrame:fn=>schedule(fn,16),cancelFrame:id=>jobs.delete(id),listenCanvas:register(canvasEvents),listenGlobal:register(globalEvents)};
 const payload=buildGraph({files:[{path:'A.md',text:'[[B]]'},{path:'B.md',text:''}],config:{include:['**']}});
 const core=new GraphCore({canvas,payload,platform});r=core.mount({onSelect:id=>details.push({id,at:now}),onFrame:s=>frames.push({selected:r?.selected,at:now,focusEdges:s.focusEdges}),...(preview?{onTouchPreview:()=>{previews.push(now);return true;}}:{})});
 const advance=until=>{let n=0;for(;;){const next=[...jobs.entries()].filter(([,j])=>j.at<=until).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!next)break;assert.ok(++n<10000);jobs.delete(next[0]);now=next[1].at;next[1].fn(now);}now=until;};
 r.focusOn('A',1.25,0);if(edit)r.setEditMode(true);advance(100);frames.length=0;
 const point=id=>{if(id===null)return {x:-500,y:-500};const n=r.NODES.find(n=>n.id===id);return {x:n.x*r.camera.zoom+r.camera.panX,y:n.y*r.camera.zoom+r.camera.panY};};
 const fire=(type,{id='A',pointerId=1,x,y,pointerType='touch',detail=1}={})=>{const p=point(id),e={pointerType,pointerId,clientX:x??p.x,clientY:y??p.y,detail,button:0,preventDefault:noop};const map=['pointerdown','click','mousedown','lostpointercapture'].includes(type)?canvasEvents:globalEvents;for(const fn of map.get(type)||[])fn(e);};
 const tap=(id='A')=>{fire('pointerdown',{id});advance(now+50);fire('pointerup',{id});return now;};
 return {r,core,details,frames,previews,advance,fire,tap,point,now:()=>now,close(){core.dispose();assert.equal(jobs.size,0);}};
}
function test(name,fn,options){const f=fixture(options);try{fn(f);checks.push(name);}finally{f.close();}}
test('Single tap selects and draws linked focus before delayed details',f=>{
 const camera={...f.r.camera},up=f.tap();assert.equal(f.r.selected,'A','touch release must update canvas selection without waiting for double tap');assert.equal(f.details.length,0);f.advance(up+16);const frame=f.frames.find(x=>x.selected==='A');assert.ok(frame);assert.ok(frame.focusEdges>0);assert.deepEqual(f.r.camera,camera);assert.equal(f.details.length,0);f.advance(up+399);assert.equal(f.details.length,0);f.advance(up+400);assert.deepEqual(f.details,[{id:'A',at:up+400}]);timings.push({releaseToVisualSelectionMs:0,simulatedFirstFrameMs:frame.at-up,detailsDelayMs:f.details[0].at-up});
});
test('Same-target double tap focuses within the original gesture window',f=>{const up=f.tap(),before={...f.r.camera};f.advance(up+300);f.tap();assert.equal(f.details.length,1);assert.equal(f.details[0].id,'A');f.advance(f.now()+800);assert.notDeepEqual(f.r.camera,before);assert.equal(f.details.length,1);});
test('A second tap started inside the window still focuses after a longer contact',f=>{const up=f.tap();f.advance(up+390);f.fire('pointerdown');f.advance(up+650);f.fire('pointerup');assert.equal(f.details.length,1);const before={...f.r.camera};f.advance(up+1300);assert.notDeepEqual(f.r.camera,before);});
test('Two slow taps remain single taps without focusing',f=>{const before={...f.r.camera},up=f.tap();f.advance(up+401);f.tap();f.advance(f.now()+401);assert.equal(f.details.length,2);assert.deepEqual(f.r.camera,before);});
test('Different quick targets draw the latest selection and open only its details',f=>{const up=f.tap();f.advance(up+80);const up2=f.tap('B');assert.equal(f.r.selected,'B');assert.equal(f.details.length,0);f.advance(up2+400);assert.deepEqual(f.details,[{id:'B',at:up2+400}]);});
test('Blank tap clears the canvas immediately and closes details after the window',f=>{f.r.selected='A';const up=f.tap(null);assert.equal(f.r.selected,null);assert.equal(f.details.length,0);f.advance(up+400);assert.deepEqual(f.details,[{id:null,at:up+400}]);});
test('Long press previews without selecting or opening details',f=>{f.fire('pointerdown');f.advance(650);f.fire('pointerup');f.advance(1200);assert.equal(f.previews.length,1);assert.equal(f.r.selected,null);assert.equal(f.details.length,0);},{preview:true});
test('Pan does not select or open details',f=>{const p=f.point('A');f.fire('pointerdown');f.fire('pointermove',{x:p.x+35,y:p.y+20});f.fire('pointerup',{x:p.x+35,y:p.y+20});f.advance(1000);assert.equal(f.details.length,0);assert.equal(f.r.selected,null);});
test('Pinch cancels a pending single-tap detail action',f=>{const up=f.tap(),p=f.point('A');f.advance(up+80);f.fire('pointerdown');f.fire('pointerdown',{pointerId:2,x:p.x+80,y:p.y});f.fire('pointermove',{pointerId:2,x:p.x+120,y:p.y});f.fire('pointerup');f.fire('pointerup',{pointerId:2});f.advance(1300);assert.equal(f.details.length,0);});
for(const cancel of ['pointercancel','lostpointercapture'])test(cancel+' prevents a ghost tap',f=>{f.fire('pointerdown');f.fire(cancel);f.fire('pointerup');f.advance(1000);assert.equal(f.r.selected,null);assert.equal(f.details.length,0);});
for(const action of ['blur','pause','dispose'])test(action+' clears deferred details',f=>{const up=f.tap();if(action==='blur')f.fire('blur');else f.core[action]();f.advance(up+800);assert.equal(f.details.length,0);});
for(const action of ['pan','pinch','long-press','pointercancel','lostpointercapture','blur','pause','edit-mode'])test(action+' keeps confirmed sidebar and selection consistent after a pending tap',f=>{
 const stable=f.tap('B');f.advance(stable+400);assert.equal(f.details.at(-1).id,'B');const up=f.tap('A');assert.equal(f.r.selected,'A');f.advance(up+40);
 const p=f.point('A');
 if(action==='blur')f.fire('blur');else if(action==='pause')f.core.pause();else if(action==='edit-mode')f.r.setEditMode(true);
 else{f.fire('pointerdown');if(action==='pan'){f.fire('pointermove',{x:p.x+40,y:p.y+25});f.fire('pointerup',{x:p.x+40,y:p.y+25});}
 else if(action==='pinch'){f.fire('pointerdown',{pointerId:2,x:p.x+80,y:p.y});f.fire('pointermove',{pointerId:2,x:p.x+120,y:p.y});f.fire('pointerup');f.fire('pointerup',{pointerId:2});}
 else if(action==='long-press'){f.advance(f.now()+510);f.fire('pointerup');}else{f.fire(action);f.fire('pointerup');}}
 f.advance(f.now()+800);assert.equal(f.r.selected,'B','canceled unconfirmed highlight must match the last confirmed details');assert.equal(f.details.length,1);
},{preview:true});
test('Canceling a chain of fast taps restores the last confirmed selection',f=>{let up=f.tap('B');f.advance(up+400);f.tap('A');f.tap('B');f.tap('A');f.fire('blur');f.advance(f.now()+800);assert.equal(f.r.selected,'B');assert.equal(f.details.length,1);});
test('Touch-generated click does not deliver details early or twice',f=>{const up=f.tap();f.fire('click');assert.equal(f.details.length,0);f.advance(up+400);assert.equal(f.details.length,1);f.fire('click');assert.equal(f.details.length,1);});
test('Desktop click keeps immediate selection and details',f=>{f.fire('click',{pointerType:'mouse'});assert.equal(f.r.selected,'A');assert.deepEqual(f.details,[{id:'A',at:100}]);},{touch:false});
test('Layout-edit tap keeps immediate selection and details',f=>{const up=f.tap();assert.equal(f.r.selected,'A');assert.deepEqual(f.details,[{id:'A',at:up}]);},{edit:true});
await fs.mkdir('.local/evidence/tap-feedback-20261201',{recursive:true});await fs.writeFile('.local/evidence/tap-feedback-20261201/core.json',JSON.stringify({checks,timings,scope:'Controlled clock/16ms simulated frame over production GraphCore; not native iPad timing'},null,2));console.log(JSON.stringify({passed:checks.length,checks,timings}));
