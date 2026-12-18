import assert from 'node:assert/strict';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createLayoutStore,createLayoutModel,createLayoutEditor} from '../dist/graph-core.mjs';
import {scopedCheckpoint} from '../src/sync/scoped-host-bridge.mjs';
import {validateSchema3Snapshot,probeSchema3Snapshot} from '../src/sync/layout-prototype.mjs';
// 1.0.8 field report (red-107 follow-up): the device layout store can retain
// outline guards from before an edit or rebuild, so its derived structures
// table may be missing entries or carry a stale count while the saved group
// membership and geometry are still exact. Shared records stay strict, but the
// device-local checkpoint used by review/publication must repair that snapshot
// instead of throwing layout-identity and leaving the settings review door dead.
const d=await refreshDevice();
try{
 await d.host.startEasySync();
 const g=d.graph(),radius=g.meta.layout_root_radius,createModel=()=>createLayoutModel(g.nodes,radius);
 const model=createModel(),editor=createLayoutEditor(g.nodes,radius);
 const node=g.nodes.find(n=>n.kind==='heading'&&n.path==='Synthetic/A.md'&&n.title==='Second');
 assert(node);
 editor.begin(node.id);editor.move(node.x+30,node.y+5);editor.commit();
 const key=model.groupKey(node.id);let snapshot;
 await createLayoutStore(d.host.store.snapshot(),async v=>{snapshot=v;}).command({},'edit',key,model.capture(key));
 snapshot.revision=d.host.scopeState().accepted.snapshot.revision;
 const saved=await d.host.saveLayout(snapshot);await d.host.settled();
 assert.equal(saved.kind,'saved-draft');
 const accepted=structuredClone(d.host.scopeState().accepted.snapshot),note=Object.values(accepted.groups)[0].note;
 const prepared={createModel};
 assert(Array.isArray(accepted.structures[note])&&accepted.structures[note].length>0);
 assert.deepEqual(scopedCheckpoint(accepted,prepared),accepted,'exact device snapshot is unchanged');
 // Missing structures entry: the real vault had heading+note groups whose note
 // was absent from the derived table.
 const missing=structuredClone(accepted);delete missing.structures[note];
 assert.throws(()=>validateSchema3Snapshot(missing),/layout-identity/);
 const repaired=scopedCheckpoint(missing,prepared);
 assert.deepEqual(Object.keys(repaired.groups),Object.keys(accepted.groups));
 assert.deepEqual(repaired.groups[key].points,accepted.groups[key].points,'geometry is preserved');
 assert.deepEqual(repaired.structures[note],accepted.structures[note],'structures are derived again');
 assert.doesNotThrow(()=>validateSchema3Snapshot(repaired));
 assert.equal(probeSchema3Snapshot(repaired,createModel).ok,true);
 // Stale count in the structures guard.
 const stale=structuredClone(accepted);
 stale.groups[key]={...stale.groups[key],structure:stale.groups[key].structure.replace(/:\d+$/,":999")};
 assert.throws(()=>validateSchema3Snapshot(stale),/layout-identity/);
 const fixed=scopedCheckpoint(stale,prepared);
 assert.equal(fixed.groups[key].structure.split(':')[2],String(accepted.structures[note].length));
 assert.doesNotThrow(()=>validateSchema3Snapshot(fixed));
 assert.equal(probeSchema3Snapshot(fixed,createModel).ok,true);
 console.log('PASS sync_local_layout_repair_check');
}finally{await d.close();}
