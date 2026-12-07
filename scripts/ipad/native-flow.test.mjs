import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeFlow} from './native-flow.mjs';
test('resume keeps an already open settings dialog only in the exact active vault',async()=>{
 let touches=0;const xml='<XCUIElementTypeStaticText label="Owned case" visible="true" x="108" y="722" width="202" height="50"/><XCUIElementTypeTextField value="Search settings..."/>';
 const flow=nativeFlow({api:async(m,p)=>{if(p.endsWith('/source'))return xml;if(p.endsWith('/actions'))touches++;return {bundleId:'md.obsidian'};},prefix:'/session/owned',ledger:{},persist:async()=>{},artifact:async()=>{},wait:async()=>{}});
 await flow.settings('Owned case');assert.equal(touches,0,'Manual navigation must not be undone by resume');
 await assert.rejects(flow.settings('Different case'),/指定库/);assert.equal(touches,0);
});
test('resume preserves a manually expanded diagnostic panel instead of reopening settings',async()=>{
 const calls=[];
 const api=async(method,route)=>{calls.push([method,route]);if(route.endsWith('/execute/sync'))return {bundleId:'md.obsidian'};if(route.endsWith('/source'))return '<XCUIElementTypeStaticText label="KM Automation Repro abcdef Direct" visible="true" x="108" y="722" width="202" height="50"/><XCUIElementTypeTextField value="Search settings..."/><XCUIElementTypeButton label="Advanced &amp; recovery, Advanced &amp; recovery"/><XCUIElementTypeButton label="Diagnostics, Diagnostics"/>';throw Error('Must not touch or reopen the already prepared panel');};
 const flow=nativeFlow({api,prefix:'/session/owned',ledger:{},persist:async()=>{},artifact:async()=>{},wait:async()=>{}});
 assert.equal(typeof flow.ensurePluginSettings,'function');
 await flow.ensurePluginSettings('KM Automation Repro abcdef Direct');
 assert(calls.every(([method,route])=>method==='GET'||route.endsWith('/execute/sync')));
 assert(!calls.some(([,route])=>route.endsWith('/actions')));
});
test('foreign foreground refuses coordinate action before any touch is emitted',async()=>{
 const calls=[];const flow=nativeFlow({api:async(m,p)=>{calls.push(p);return {bundleId:'other.app'};},prefix:'/session/owned',ledger:{},persist:async()=>{},artifact:async()=>{},wait:async()=>{}});
 await assert.rejects(flow.touch(388,600),/回到本轮合成库/);
 assert.equal(calls.length,1);
});
test('owned marker guard runs before capture authorization and one-shot actions',async()=>{
 let actions=0;
 const flow=nativeFlow({api:async(m,p)=>p.endsWith('/source')?'<XCUIElementTypeStaticText label="Case" visible="true" x="108" y="722" width="202" height="50"/>':{bundleId:'md.obsidian'},prefix:'/session/owned',ledger:{},persist:async()=>{},artifact:async()=>{},guard:async()=>{throw Error('owned marker changed');}});
 await assert.rejects(flow.exactVault('Case'),/marker changed/);
 await assert.rejects(flow.action('restart',async()=>false,async()=>actions++),/marker changed/);
 assert.equal(actions,0);
});
test('missing control requests assistance after at most three scrolls',async()=>{
 let scrolls=0;
 const flow=nativeFlow({api:async(m,p,b)=>{if(p.endsWith('/source'))return '<root/>';if(b?.script==='mobile: dragFromToForDuration')scrolls++;return {bundleId:'md.obsidian'};},prefix:'/session/owned',ledger:{},persist:async()=>{},artifact:async()=>{},wait:async()=>{}});
 await assert.rejects(flow.inView('Missing'),/滚入设置可见区/);assert(scrolls<=3);
});
