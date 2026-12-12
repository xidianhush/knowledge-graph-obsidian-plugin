import test from 'node:test';
import assert from 'node:assert/strict';
import {activeVault,inventoryDigest,newReport,firstGuidance,enableSync,changedPid,isOriginalBlocker} from './recovery.mjs';
import {nativeFlow} from './native-flow.mjs';
import {verifyJoinReport,controlRect} from './scenario-core.mjs';
test('active vault requires sidebar footer, rejects picker and arbitrary name matches',()=>{
 const tag='<XCUIElementTypeStaticText label="Case" visible="true" x="108" y="722" width="202" height="50"/>';
 assert.equal(activeVault(tag,'Case'),true);assert.equal(activeVault(tag.replace('722','300'),'Case'),false);
 assert.equal(activeVault(tag+'<XCUIElementTypeButton label="Create new vault"/>','Case'),false);
 assert.equal(activeVault(tag.replace('true','false'),'Case'),false);
});
test('pinned narrow sidebar uses bottom-anchored multiline vault title without accepting picker rows',()=>{const tag='<XCUIElementTypeStaticText label="Case" visible="true" x="92" y="664" width="104" height="124"/>';assert.equal(activeVault(tag,'Case'),true);assert.equal(activeVault(tag.replace('664','300'),'Case'),false);assert.equal(activeVault(tag+'<XCUIElementTypeButton label="Create new vault"/>','Case'),false);});
test('narrow footer keeps vault title at sidebar inset without accepting wide or picker rows',()=>{const tag='<XCUIElementTypeStaticText label="Case" visible="true" x="48" y="722" width="195" height="50"/>';assert.equal(activeVault(tag,'Case'),true);assert.equal(activeVault(tag.replace('x="48"','x="480"'),'Case'),false);assert.equal(activeVault(tag+'<XCUIElementTypeButton label="Create new vault"/>','Case'),false);});
test('inventory digest is stable across ordering, binds both paths and bytes',()=>{
 assert.equal(inventoryDigest({b:'2',a:'1'}),inventoryDigest({a:'1',b:'2'}));
 assert.notEqual(inventoryDigest({a:'1'}),inventoryDigest({b:'1'}));
});
test('report freshness uses phase inventory and excludes adoption despite clock skew',()=>{
 const reports=[{name:'adoption',hash:'a',data:{timestamp:'2099-01-01'}},{name:'fresh',hash:'b',data:{timestamp:'2001-01-01'}}];
 assert.equal(newReport(reports,{adoption:'a'},['adoption']).name,'fresh');
 assert.equal(newReport(reports,{adoption:'a',fresh:'b'},[]),null);
});
test('resume after Later and sync enabled never requires disappeared controls',async()=>{
 const state={firstGuidanceObserved:true};let touched=0;
 const flow={has:async l=>l!=='Later',action:async(k,observe,act)=>{assert.equal(await observe(),true);},source:async()=>'<XCUIElementTypeSwitch label="Layout sync"/>',inView:async()=>{throw Error('must observe before locating');},tap:async()=>touched++};
 await firstGuidance({flow,state,persist:async()=>{},artifact:async()=>{throw Error('must not recapture');}});
 await enableSync(flow);assert.equal(touched,0);
});
test('PID evidence requires two positive distinct process IDs',()=>{
 for(const pair of [[1,undefined],[undefined,2],[0,2],[3,3]])assert.equal(changedPid(...pair),false);
 assert.equal(changedPid(3,4),true);
});
test('a faulted or incomplete report cannot be classified as original blocker',()=>{
 const r={status:'ready',faulted:false,error:null,recoveryReason:null,outcome:{kind:'held',reason:'local-work-review'},scope:{accepted:null,localDraft:false,joinEvidence:{origin:{healthy:true,provenance:{uncertain:true,scopeEdited:false,layoutEdited:false,restored:false}}}}};
 assert.equal(isOriginalBlocker(r),true);assert.equal(isOriginalBlocker({...r,faulted:true}),false);assert.equal(isOriginalBlocker({...r,outcome:{kind:'held',reason:'waiting-note'}}),false);
});
test('already exported report bypasses folded and offscreen disclosure locators',async()=>{
 const flow=nativeFlow({api:async()=>{throw Error('no UI access required');},prefix:'/session/owned',ledger:{},persist:async()=>{},artifact:async()=>{}});
 await flow.exportReport('export',async()=>true);
});
test('missing report and oracle cannot mutually pass; disabled controls are rejected',()=>{
 assert.throws(()=>verifyJoinReport({timestamp:'2026-12-04',status:'ready',faulted:false},{},{after:'2026-12-03',freshAtLoad:false}));
 assert.throws(()=>controlRect('<XCUIElementTypeButton label="X" enabled="false" x="400" y="200" width="30" height="30"/>','X'));
});
