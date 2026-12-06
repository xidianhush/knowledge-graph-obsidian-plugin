import assert from 'node:assert/strict';
const {createSyncOnboarding}=await import('../src/sync/sync-first-use.mjs');
const {syncStatusTone}=await import('../src/sync/sync-status-tone.mjs');
let writes=[],starts=0,enabled=false,phase='idle',reason=null;const listeners=new Set();let release;
const host={saveUi:async(k,v)=>writes.push([k,v]),subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},state:()=>({attention:null}),easySyncState:()=>({phase,reason,authorization:{enabled}}),startEasySync:async()=>{starts++;if(release)await new Promise(r=>release=r);enabled=true;phase='active';reason='awaiting-transfer';return {kind:'easy-joined'};}};
for(const opts of [{initialData:{}},{initialData:null,hadConnection:true},{initialData:null,hadAuthorization:true}]){const c=createSyncOnboarding({...opts,host});await c.show();assert.equal(c.state().visible,false);c.close();}
assert.equal(writes.length,0);assert.equal(starts,0);
const c=createSyncOnboarding({initialData:null,host});assert.equal(c.state().visible,false);await c.show();assert.equal(c.state().visible,true);assert.equal(enabled,false);assert.equal(starts,0);assert.deepEqual(writes,[['syncOnboarding','shown']]);
await c.enable();assert.equal(starts,1);assert.equal(c.state().progress,true);assert.equal(c.state().enabled,true);
c.hide();await c.show();assert.equal(c.state().visible,false);assert.equal(writes.length,1);c.close();assert.equal(listeners.size,0);
phase='idle';enabled=false;const d=createSyncOnboarding({initialData:null,host});await d.show();await d.dismiss();assert.equal(d.state().visible,false);assert.deepEqual(writes.at(-1),['syncOnboarding','dismissed']);d.close();
for(const [status,tone]of [['written','success'],['clean','success'],['conflict','danger'],['damaged','danger'],['conflictPending','warning'],['waiting','warning'],['off','neutral']])assert.equal(syncStatusTone(status),tone);
console.log('First-use consent, old-user suppression, once-only display/dismiss, lifecycle and status tones passed');

enabled=false;phase='idle';let resolveSlow,slowCalls=0;const slow={...host,startEasySync:()=>{slowCalls++;return new Promise(resolve=>resolveSlow=resolve);}};
const slowController=createSyncOnboarding({initialData:null,host:slow});await slowController.show();const pending=slowController.enable();await slowController.enable();assert.equal(slowCalls,1);assert.equal(slowController.state().busy,true);resolveSlow({kind:'held'});await pending;assert.equal(slowController.state().busy,false);slowController.close();
const failure=createSyncOnboarding({initialData:null,host:{...host,startEasySync:async()=>{throw Error('connection failed');}}});await failure.show();await failure.enable();assert.ok(failure.state().error);assert.equal(failure.state().enabled,false);assert.equal(failure.state().busy,false);failure.close();
console.log('Repeated enable and connection failure retain explicit authorization and retry state');

enabled=false;phase='idle';reason=null;
const direct=createSyncOnboarding({initialData:null,host});await direct.show();
enabled=true;phase='preparing';reason='connection-failed';
assert.equal(direct.state().visible,true,'enabled preparation failure must remain visible');
assert.equal(direct.state().progress,true,'settings entry enable must show progress rather than another invitation');
phase='active';reason='clean';assert.equal(direct.state().visible,false);direct.close();
