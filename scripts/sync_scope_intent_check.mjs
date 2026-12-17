// Durable editor state is independent of the current graph and transport.
import assert from 'node:assert/strict';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';

const device=await refreshDevice();
try{
 await device.host.startEasySync();
 const history=createScopedHistory(device.transport.adapter,device.host.state().selected.vault);
 const before=await history.scan();
 const save=(include,expectedIntent=null)=>{
  const {settings,pipeline}=structuredClone(device.active());
  pipeline.config.include=include;
  return device.host.saveSettings({settings,pipeline},{persistScope:true,expectedIntent});
 };
 const first=['Synthetic/A.md'],second=['Synthetic/B.md'];
 const original=device.active().pipeline.config.include;
 device.hide(true);
 const held=await save(first);
 assert.equal(held.kind,'held');
 const old=device.host.scopeIntent();
 assert.deepEqual(old.config.include,first);
 assert.deepEqual(device.active().pipeline.config.include,original);
 assert.equal((await save(second,old.id)).kind,'held');
 const latest=device.host.scopeIntent();
 assert.notEqual(latest.id,old.id);
 assert.equal((await save(first,old.id)).reason,'scope-intent-changed');
 assert.equal((await device.host.discardScopeIntent(old.id)).reason,'scope-intent-changed');
 assert.equal((await history.scan()).fingerprint,before.fingerprint);
 device.hide(false);
 await device.reopen();await device.host.resumeEasySync();await device.host.settled();
 assert.deepEqual(device.host.scopeIntent(),latest);
 assert.deepEqual(device.active().pipeline.config.include,original);
 assert.equal((await history.scan()).fingerprint,before.fingerprint);
 assert.equal((await save(second,latest.id)).kind,'saved');
 assert.equal(device.host.scopeIntent(),null);
 assert.deepEqual(device.active().pipeline.config.include,second);
 await device.reopen();await device.host.resumeEasySync();await device.host.settled();
 assert.equal(device.host.scopeIntent(),null);
 assert.deepEqual(device.active().pipeline.config.include,second);
 assert.equal((await history.scan()).records.length,before.records.length+1);
 console.log('Local scope intent: hidden, replace, stale save/discard, reopen, explicit retry and single publication passed');
}finally{await device.close();}
