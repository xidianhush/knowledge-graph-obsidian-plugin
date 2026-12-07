import assert from 'node:assert/strict';
import {createScopeContract} from '../src/sync/scope-contract.mjs';
import {createGraphBasis} from '../src/sync/graph-basis.mjs';
let api=null;try{api=await import('../src/sync/scoped-recovery.mjs');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
assert.ok(api,'complete scope recovery must expose paired scope and layout choices');
const vault='a'.repeat(32),installation='b'.repeat(32),contract=createScopeContract({include:['PC/**']}),basis=await createGraphBasis({files:[],nodes:[],compatibility:contract.compatibility});
const snapshot={schemaVersion:3,revision:0,groups:{},structures:{}},root={protocol:1,kind:'scope',vault,id:'c'.repeat(32),parents:[],contract,checkpoint:snapshot,graphBasis:basis,intent:'user',origin:null};
const archive={version:1,state:{installation,accepted:null,localScopeDraft:{contract,snapshot,graphBasis:basis}},records:[root],inventory:[],blockers:[]};
const prepared={graphBasis:basis,createModel:()=>({keys:()=>[],apply:()=>({restored:0,skipped:0}),reconcile:s=>s})};
const options=await api.prepareScopedRecovery({archive,vault,prepareScope:async()=>prepared});
assert.ok(options.some(o=>o.contract.scope.include[0]==='PC/**'));
assert.ok(options.every(o=>!Object.hasOwn(o,'installation')),'backup identity is never a restored permission');
assert.ok(options.every(o=>o.snapshot&&o.graphBasis&&o.contract),'scope and coordinates remain paired');
await assert.rejects(()=>api.prepareScopedRecovery({archive:{...archive,version:99},vault,prepareScope:async()=>prepared}),/version/);
console.log('Complete recovery offers verified paired range/layout work without inheriting installation authority.');

for(const state of [{pending:{id:root.id,record:root}},{archivedPending:[{id:root.id,record:root}]}]){
 const recovered=await api.prepareScopedRecovery({archive:{version:1,records:[],state},vault,prepareScope:async()=>prepared});
 assert.ok(recovered.some(o=>o.contract.scope.include[0]==='PC/**'),'intent persisted before any shared write must be recoverable on another installation');
}

const {layout,model}=await import('./sync-auto-publish-test-helpers.mjs');
const {packSchema3Operation}=await import('../src/sync/wire-prototype.mjs');
const realSnapshot=await layout(15),realContract=createScopeContract({include:['Synthetic/**']}),scopeRecord={...root,contract:realContract};
const changes=Object.entries(realSnapshot.groups).map(([group,record])=>({group,value:{schemaVersion:3,record,structures:realSnapshot.structures}}));
const operation=packSchema3Operation({vault,id:'d'.repeat(32),parents:[],changes});
const record={protocol:1,kind:'layout',vault,id:operation.id,parents:[root.id],scopeRef:root.id,graphBasis:basis,intent:'user',operation};
for(const state of [{pending:{id:record.id,record,proposal:realSnapshot}},{archivedPending:[{id:record.id,record,proposal:realSnapshot}]}]){
 const recovered=await api.prepareScopedRecovery({archive:{version:1,records:[scopeRecord],state},vault,prepareScope:async()=>({graphBasis:basis,createModel:model})});
 assert.ok(recovered.some(o=>Object.keys(o.snapshot.groups).length&&!o.blocked),'pending and archived layout coordinates remain a recoverable paired choice');
}
