import assert from 'node:assert/strict';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
import {syncStatusTone} from '../src/sync/sync-status-tone.mjs';
const checks=[];
const renamed='# First\nBody\n# Renamed\n';
// A structure reconcile legitimately rewrites derived heading ids; user work is
// the group membership and the note geometry, which must survive untouched.
function sameLayout(actual,expected){
 assert.deepEqual(Object.keys(actual.groups).sort(),Object.keys(expected.groups).sort());
 for(const key of Object.keys(expected.groups)){
  const g=actual.groups[key],e=expected.groups[key];
  assert.equal(g.note,e.note);
  assert.deepEqual(g.points.map(p=>[p.x,p.y]),e.points.map(p=>[p.x,p.y]));
  assert.deepEqual(g.shape.map(s=>s.r),e.shape.map(s=>s.r));
 }
}
// Reproduces the 1.0.8 field report: a manual group layout is saved, then the
// note's heading is edited while the automatic structural reconcile is being
// written. The write lands, its acceptance loses the epoch race, and the local
// intent used to become a permanent manual publication review ("Saved local
// work needs review before publishing") even after the graph settled.
async function seedManualLayout(d){
 const g=d.graph(),model=createLayoutModel(g.nodes,g.meta.layout_root_radius),editor=createLayoutEditor(g.nodes,g.meta.layout_root_radius);
 const node=g.nodes.find(n=>n.kind==='heading'&&n.path==='Synthetic/A.md'&&n.title==='Second');
 editor.begin(node.id);editor.move(node.x+30,node.y+5);editor.commit();
 const key=model.groupKey(node.id);let snapshot;
 await createLayoutStore(d.host.store.snapshot(),async v=>{snapshot=v;}).command({},'edit',key,model.capture(key));
 snapshot.revision=d.host.scopeState().accepted.snapshot.revision;
 const saved=await d.host.saveLayout(snapshot);await d.host.settled();
 assert.equal(saved.kind,'saved-draft');
 assert.equal(Object.keys(d.host.scopeState().accepted.snapshot.groups).length,1);
 return structuredClone(d.host.scopeState().accepted.snapshot);
}
async function interruptReconcile(d){
 let fired=false;
 d.hook(async step=>{if(!fired&&step==='scoped:after-write'){fired=true;d.invalidate();}});
 d.change(renamed);
 const first=await d.host.graphReady();
 assert.equal(first.kind,'held');
 assert.equal(d.host.state().attention?.kind,'updating');
 assert.equal(syncStatusTone(d.host.state().attention.kind),'neutral');
 const pending=d.host.scopeState().pending;
 assert(pending&&pending.record.kind==='layout'&&pending.record.intent==='structure');
 return pending;
}
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;const d=await refreshDevice();try{await d.host.startEasySync();await fn(d);checks.push(name);}finally{await d.close();}}
await test('interrupted automatic structure write settles without manual review',async d=>{
 const saved=await seedManualLayout(d),pending=await interruptReconcile(d),history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault);
 const scan=await history.scan();
 assert(scan.records.some(r=>r.id===pending.id),'the interrupted write is already durable');
 const second=await d.host.graphReady();
 assert.equal(second.kind,'accepted');
 assert.equal(d.host.state().attention,null);
 assert.equal(d.host.scopeState().pending,null);
 sameLayout(d.host.scopeState().accepted.snapshot,saved);
 const accepted=d.host.scopeState().accepted,group=Object.values(accepted.snapshot.groups)[0];
 assert(accepted.snapshot.structures[group.note].some(node=>node.title==='Renamed'),'derived structure follows the edited heading');
 const third=await d.host.graphReady();
 assert.equal(third.kind,'noop');
 assert.equal(d.host.state().attention,null);
 const after=await history.scan();
 assert.equal(after.records.filter(r=>r.id===pending.id).length,1,'acceptance must retain the original record, not duplicate it');
 assert(after.inventory.length>=scan.inventory.length);
});
await test('settled interruption is a plain candidate for a peer device',async d=>{
 const saved=await seedManualLayout(d);await interruptReconcile(d);await d.host.graphReady();
 assert.equal(d.host.scopeState().pending,null);
 const peer=await refreshDevice({transport:d.transport,files:d.files});
 try{await peer.host.startEasySync();const received=await peer.host.receive();assert(['accepted','noop'].includes(received.kind));assert.equal(peer.host.state().attention,null);sameLayout(peer.host.scopeState().accepted.snapshot,saved);}finally{await peer.close();}
});
await test('cold reopen continues the interrupted write instead of prompting',async d=>{
 await seedManualLayout(d);const pending=await interruptReconcile(d);
 await d.reopen();
 assert.equal(d.host.scopeState().pending?.id,pending.id);
 await d.host.resumeEasySync();
 assert.equal(d.host.scopeState().pending,null);
 assert.equal(d.host.state().attention,null);
});
await test('peer work descending from the interrupted record keeps explicit review',async d=>{
 await seedManualLayout(d);const pending=await interruptReconcile(d),history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault);
 await history.writeRecord({...pending.record,id:'f'.repeat(32),operation:{...pending.record.operation,id:'f'.repeat(32)},parents:[pending.id],intent:'user'});
 d.hook(async()=>{});
 const r=await d.host.graphReady();
 assert.equal(r.kind,'held');
 assert.notEqual(d.host.state().attention?.kind,'damaged');
 assert.equal(d.host.state().attention?.action,'scope');
 assert.notEqual(syncStatusTone(d.host.state().attention?.kind),'success');
 assert.equal(d.host.scopeState().pending.id,pending.id);
});
console.log(JSON.stringify({pass:true,checks}));
