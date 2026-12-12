import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {caseVaultName,decodeFixture,controlRect,observedAction,verifyJoinReport} from './scenario-core.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
function fixture(){const payload={},hashes={};for(const p of ['Synthetic/A.md','Synthetic/B.md','Welcome.md',`Knowledge Map Sync/bootstrap-v1/${'a'.repeat(32)}/aa.json`,...Array.from({length:22},(_,i)=>`Knowledge Map Sync/scoped-v1/${'a'.repeat(32)}/ops/${i.toString(16).padStart(32,'0')}.json`)]){const b=Buffer.from(p.endsWith('.md')?'Synthetic only':'{}');payload[p]=b.toString('base64');hashes[p]=sha(b);}return {payload,manifest:{hashes,scopedRecords:22,sharedFiles:23,notes:3}};}
test('new case names cannot address a daily vault, path or URL',()=>{
 assert.equal(caseVaultName('20261204-ab12','Restart'),'KM Automation Repro 20261204-ab12 Restart');
 for(const [id,mode]of [['../Daily','Direct'],['abcd1234','Daily'],['https://bad','Restart']])assert.throws(()=>caseVaultName(id,mode));
});
test('frozen history preserves every byte and excludes config, traversal, corruption and missing records',()=>{
 const f=fixture(),decoded=decodeFixture(f.payload,f.manifest);assert.equal(Object.keys(decoded).length,26);
 for(const [p,b]of Object.entries(decoded))assert.equal(sha(b),f.manifest.hashes[p]);
 for(const kind of ['config','traversal','corrupt','missing']){const x=fixture();if(kind==='config')x.payload['.obsidian/plugins/x/data.json']='e30=';if(kind==='traversal')x.payload['Synthetic/../Daily.md']='YQ==';if(kind==='corrupt')x.payload['Synthetic/A.md']='YQ==';if(kind==='missing')delete x.payload[Object.keys(x.payload).at(-1)];assert.throws(()=>decodeFixture(x.payload,x.manifest));}
});
test('source coordinates must be unique and inside the safe viewport; folded text hit targets use the label text',()=>{
 const xml='<XCUIElementTypeButton label="Advanced &amp; recovery, Advanced &amp; recovery" x="381" y="500" width="701" height="22"><XCUIElementTypeButton label="Advanced &amp; recovery" x="397" y="501" width="155" height="21"/></XCUIElementTypeButton>';
 assert.deepEqual(controlRect(xml,'Advanced & recovery',{disclosure:true}),{x:481,y:511});
 assert.throws(()=>controlRect(xml.replace('y="500"','y="900"'),'Advanced & recovery',{disclosure:true}));
 assert.throws(()=>controlRect('<XCUIElementTypeButton label="Confirm" x="NaN" y="12" width="3" height="4"/>','Confirm'));
 const nav='<XCUIElementTypeStaticText label="Community plugins" x="110" y="473" width="170" height="20"/><XCUIElementTypeStaticText label="Community plugins" x="401" y="215" width="180" height="22"/>';
 assert.deepEqual(controlRect(nav,'Community plugins',{type:'StaticText',area:{left:60,top:120,right:320,bottom:770}}),{x:195,y:483});
});
test('settings rows reported invisible by the web view can still use the unique widest row inside the safe area',()=>{
 const xml='<XCUIElementTypeButton label="Diagnostics" enabled="true" visible="false" x="398" y="633" width="667" height="45"/><XCUIElementTypeButton label="Diagnostics" enabled="true" visible="false" x="422" y="645" width="85" height="21"/>';
 const area={left:370,top:108,right:1082,bottom:820};
 assert.throws(()=>controlRect(xml,'Diagnostics',{area}));
 assert.deepEqual(controlRect(xml,'Diagnostics',{allowInvisible:true,preferRow:true,area}),{x:731,y:655});
 assert.throws(()=>controlRect(xml.replace('width="667"','width="85"'),'Diagnostics',{allowInvisible:true,preferRow:true,area}));
});

test('a lost unsafe click stops for assistance and resumes by observing, never automatically clicking twice',async()=>{
 const ledger={},events=[];let done=false;
 const run=()=>observedAction({key:'enable-sync',ledger,persist:async()=>events.push('persist'),observe:async()=>done,act:async()=>events.push('click'),wait:async()=>{},polls:2});
 const first=await run();assert.equal(first.status,'needs-assistance');assert.equal(events.filter(x=>x==='click').length,1);assert.equal(events[0],'persist');
 const second=await run();assert.equal(second.status,'needs-assistance');assert.equal(events.filter(x=>x==='click').length,1);
 done=true;assert.equal((await run()).status,'passed');assert.equal(events.filter(x=>x==='click').length,1);
});
test('safe export permits only bounded attempts and never reports gesture acknowledgement as success',async()=>{
 let clicks=0;const result=await observedAction({key:'export',ledger:{},persist:async()=>{},observe:async()=>false,act:async()=>clicks++,wait:async()=>{},polls:2,safeRepeat:true});
 assert.equal(clicks,2);assert.equal(result.status,'needs-assistance');
});
function report(){return {timestamp:'2026-12-04T02:00:00Z',status:'ready',faulted:false,pending:null,pendingSave:null,saveError:null,selectionPending:null,rotationPending:null,externalPending:false,layoutDraft:null,attemptConflict:null,error:null,recoveryReason:null,scope:{accepted:{fingerprint:'source',records:22},pending:null,localDraft:false,joinEvidence:{freshAtLoad:false,origin:{fresh:true,healthy:true,provenance:{uncertain:false,scopeEdited:false,layoutEdited:false,restored:false}}}},accepted:{snapshot:{groups:{one:{points:[]}}}},view:{groups:{one:{points:[]}},busy:false}};}
test('new runtime report must match original history and both accepted and rendered geometry, with no pending work',()=>{
 const expected={scopeFingerprint:'source',records:22,layoutGroups:{one:{points:[]}}};
 assert.equal(verifyJoinReport(report(),expected,{after:'2026-12-04T01:00:00Z',freshAtLoad:false}).status,'passed');
 for(const kind of ['old','view','scope','pending','origin']){const r=report();if(kind==='old')r.timestamp='2020-01-01';if(kind==='view')r.view.groups={};if(kind==='scope')r.scope.accepted.records=1;if(kind==='pending')r.pendingSave={id:'x'};if(kind==='origin')r.scope.joinEvidence.origin.provenance.uncertain=true;assert.throws(()=>verifyJoinReport(r,expected,{after:'2026-12-04T01:00:00Z',freshAtLoad:false}));}
});
test('missing clear-state diagnostics and pending selection cannot pass as healthy',()=>{
 const expected={scopeFingerprint:'source',records:22,layoutGroups:{one:{points:[]}}};
 for(const k of ['saveError','selectionPending','rotationPending','externalPending']){const r=report();delete r[k];assert.throws(()=>verifyJoinReport(r,expected,{after:'2026-12-03',freshAtLoad:false}));}
 const r=report();r.selectionPending={id:'blocked'};assert.throws(()=>verifyJoinReport(r,expected,{after:'2026-12-03',freshAtLoad:false}));
});
