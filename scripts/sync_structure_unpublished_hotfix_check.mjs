import assert from 'node:assert/strict';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
const text=n=>'# First\nBody\n# Edit '+n+'\n';
const checks=[];
// A crash between staging a structural intent and writing it leaves the record
// only in the local journal. This helper reproduces exactly that state.
async function stale(d){
 let fired=false;d.hook(async s=>{if(!fired&&s==='scoped:before-write'){fired=true;d.change(text(2));}});
 d.change(text(1));await d.host.graphReady();d.hook(async()=>{});
 const p=d.host.scopeState().pending;assert(p&&p.record.kind==='scope'&&p.record.intent==='structure');
 return structuredClone(p);
}
async function test(name,fn){
 if(process.env.CASE&&!name.includes(process.env.CASE))return;
 const d=await refreshDevice();
 try{await d.host.startEasySync();await fn(d);checks.push(name);}finally{await d.close();}
}
await test('unpublished structure intent is never written automatically; explicit review archives it and publishes the current structure',async d=>{
 const pending=await stale(d),history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault),before=await history.scan();
 assert(!before.records.some(r=>r.id===pending.id),'fault injection must leave the intent unpublished');
 await d.host.graphReady();
 const attention=d.host.state().attention;
 assert.equal(attention?.kind,'draftReview','an unpublished intent asks for a publication review, not damage recovery');
 assert.equal(attention?.reason,'structure-pending-unpublished');
 assert.equal(attention?.action,'publish');
 assert.deepEqual(d.host.scopeState().pending,pending,'automatic resume retains the intent');
 const held=await history.scan();
 assert(!held.records.some(r=>r.id===pending.id),'automatic resume must not write the stale record');
 assert.deepEqual(held.inventory,before.inventory);
 const review=await d.host.previewPublication();
 assert.equal(review.kind,'publication-review');assert.equal(review.pendingUnpublished,true);
 assert.equal(review.pending.id,pending.id);
 const confirmed=await d.host.confirmPublication(review.token);
 assert.equal(confirmed.kind,'accepted',JSON.stringify(confirmed));await d.host.settled();
 const accepted=d.host.scopeState().accepted;
 assert.equal(d.host.scopeState().pending,null);
 assert.equal(d.host.state().attention,null);
 // No published ghost: the stale ID never reached the log, one clean successor did.
 const after=await history.scan();
 assert(!after.records.some(r=>r.id===pending.id),'the stale intent must be archived, not published');
 const added=after.records.filter(r=>!before.records.some(b=>b.id===r.id));
 assert.equal(added.length,1);
 assert.equal(added[0].intent,'structure');
 assert(added[0].graphBasis.files.some(f=>f.path==='Synthetic/A.md'),'the successor carries the current graph basis');
 // The current graph is now the accepted position.
 assert.equal((await d.host.graphReady()).kind,'noop');
 assert.equal(d.host.scopeState().pending,null);
});
await test('explicit review publishes a surviving local draft together with the current structure and clears the stale draft',async d=>{
 const pending=await stale(d),history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault),before=await history.scan();
 const g=d.graph(),m=createLayoutModel(g.nodes,g.meta.layout_root_radius),editor=createLayoutEditor(g.nodes,g.meta.layout_root_radius);
 // Move a heading that survives the title edits: the draft has real value.
 const node=g.nodes.find(n=>n.kind==='heading'&&n.path==='Synthetic/B.md'&&n.title==='First');
 editor.begin(node.id);editor.move(node.x+0.2,node.y+0.1);editor.commit();
 const key=m.groupKey(node.id);let edit;
 await createLayoutStore(d.host.store.snapshot(),async v=>{edit=v;}).command({},'edit',key,m.capture(key));
 await d.host.saveLayout(edit);await d.host.settled();
 const draft=d.host.state().session.localState.layoutDraft;
 assert(draft,'layout draft is saved locally');assert.deepEqual(d.host.scopeState().pending,pending);
 await d.host.graphReady();
 assert.equal(d.host.scopeState().pending.id,pending.id,'automatic resume must not overwrite the saved draft');
 assert.equal((await history.scan()).records.some(r=>r.id===pending.id),false);
 d.change(text(3));await d.host.graphReady();
 assert.equal(d.host.state().attention?.kind,'draftReview');
 assert.equal(d.host.state().attention?.reason,'structure-pending-unpublished');
 const review=await d.host.previewPublication();
 assert.equal(review.pendingUnpublished,true);assert.equal(review.draft.id,draft.id);
 const confirmed=await d.host.confirmPublication(review.token);
 assert.equal(confirmed.kind,'accepted',JSON.stringify(confirmed));await d.host.settled();
 assert.equal(d.host.scopeState().pending,null,'no stale intent remains');
 const after=await history.scan();
 assert(!after.records.some(r=>r.id===pending.id));
 assert.equal(after.records.length,before.records.length+1,'one accepted structure successor');
 const accepted=d.host.scopeState().accepted;
 assert.ok(accepted.snapshot.groups[key],'the surviving draft group is published');
 assert.equal(d.host.state().session.localState.layoutDraft,null,'the replaced draft is cleared after acceptance');
 assert.equal(d.host.state().attention,null);
 assert.equal(createScopedHistory(d.transport.adapter,d.host.state().selected.vault) instanceof Object,true);
});
await test('reopening the app keeps the unpublished intent reviewable and continues after confirmation',async d=>{
 const pending=await stale(d);
 await d.reopen();
 assert.equal(d.host.scopeState().pending.id,pending.id,'reopening retains the journaled intent');
 await d.host.resumeEasySync();
 assert.equal(d.host.state().attention?.reason,'structure-pending-unpublished');
 assert.equal(d.host.scopeState().pending.id,pending.id,'automatic resume still does not write it');
 const review=await d.host.previewPublication();
 assert.equal(review.pendingUnpublished,true);
 const confirmed=await d.host.confirmPublication(review.token);
 if(confirmed.kind!=='accepted')throw Error('confirm:'+JSON.stringify(confirmed));
 assert.equal(d.host.scopeState().pending,null);
});
await test('undo back to the accepted graph archives the stale intent without publishing',async d=>{
 const pending=await stale(d),history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault),before=await history.scan();
 d.change('# First\nBody\n# Second\n');
 await d.host.graphReady();
 assert.equal(d.host.state().attention?.reason,'structure-pending-unpublished');
 assert.deepEqual(d.host.scopeState().pending,pending);
 const review=await d.host.previewPublication();
 assert.equal(review.pendingUnpublished,true);
 assert.equal((await d.host.confirmPublication(review.token)).kind,'noop');
 assert.equal(d.host.scopeState().pending,null,'the undo case archives only');
 const after=await history.scan();
 assert.deepEqual(after.records.map(r=>r.id),before.records.map(r=>r.id),'no publication record for an undo');
 assert.deepEqual(after.inventory,before.inventory);
});
await test('cancelling the review leaves the stale intent and shared history untouched',async d=>{
 const pending=await stale(d),history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault),before=await history.scan();
 await d.host.graphReady();
 const review=await d.host.previewPublication();
 assert.equal(review.pendingUnpublished,true);
 await d.host.discardReview(review.token);
 assert.equal(d.host.scopeState().pending.id,pending.id,'cancel keeps the original intent');
 assert.equal(d.host.state().attention?.reason,'structure-pending-unpublished');
 const after=await history.scan();
 assert.deepEqual(after.records.map(r=>r.id),before.records.map(r=>r.id));
 assert.deepEqual(after.inventory,before.inventory);
});
console.log(checks.join('\n'));