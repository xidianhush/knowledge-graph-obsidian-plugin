// Private-cache compaction: checkpoint replay, real file removal, refusals and
// the cleanup admission that must work while the soft budget is paused.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildGraph} from '../dist/pipeline.mjs';
import {createLayoutModel,createLayoutEditor,createLayoutStore} from '../dist/graph-core.mjs';
import {createLayoutActionAuthor} from '../src/sync/author-prototype.mjs';
import {createDurableSyncSession} from '../src/sync/persistence-prototype.mjs';
import {createPrivateStoreBudget} from '../src/sync/private-store-budget-prototype.mjs';
import {createNodeSyncStore} from './sync-node-store.mjs';
import {testMemoryStore} from './sync-host-test-helpers.mjs';
const ROOT=fileURLToPath(new URL('../',import.meta.url)),BASE=path.join(ROOT,'.local/sync-compact');
const vault='c'.repeat(32),installation='d'.repeat(32),ID=n=>n.toString(16).padStart(32,'0'),clone=x=>structuredClone(x);
const files=[{path:'Synthetic/A.md',text:'# First\nfirst body\n## Child\nchild\n# Second\nsecond body'},
 {path:'Synthetic/B.md',text:'# Another\nbody\n# Other\nbody'}];
const factory=(items=files)=>()=>{const g=buildGraph({files:items,config:{include:['**']}});return createLayoutModel(g.nodes,g.meta.layout_root_radius);};
const empty={schemaVersion:3,revision:9,groups:{},structures:{}};
const context=accepted=>({vault,sharedScanComplete:true,records:accepted?.operations||[],appliedIds:accepted?.appliedIds||[],localBaseline:accepted?.snapshot||empty});
async function input(file='Synthetic/A.md',title='Second'){
 const g=buildGraph({files,config:{include:['**']}}),m=createLayoutModel(g.nodes,g.meta.layout_root_radius),e=createLayoutEditor(g.nodes,g.meta.layout_root_radius);
 const n=g.nodes.find(n=>n.path===file&&n.title===title);assert.equal(e.begin(n.id),null);e.move(n.x+12,n.y+3);e.commit();let disk;
 const store=createLayoutStore(null,async value=>disk=clone(value)),group=m.groupKey(n.id);
 await store.command({},'edit',group,m.capture(group));
 return [{group,value:{schemaVersion:3,record:disk.groups[group],structures:disk.structures}}];
}
const change=await input();
function author(options={}){let id=1;return createLayoutActionAuthor({vault,createModel:factory(),nextId:()=>ID(id++),...options});}
function open(root){const privateStore=createNodeSyncStore(path.join(root,'private')),sharedStore=createNodeSyncStore(path.join(root,'shared'));
 return {privateStore,sharedStore,session:createDurableSyncSession({privateStore,sharedStore,vault,installation,createModel:factory()})};}
const checks=[];
async function test(name,fn){await fn();checks.push(name);}
await fs.mkdir(BASE,{recursive:true});

await test('compaction keeps observable state and shrinks the journal',async()=>{
 const root=await fs.mkdtemp(path.join(BASE,'-')),first=open(root);
 await first.session.open();
 await first.session.initialize({localBaseline:empty,source:'explicit-empty'});
 const draft=author().prepareEdit(context(),change);await first.session.stage(draft);
 assert.equal((await first.session.publish()).kind,'accepted');
 await first.session.compareAndSetLocalDocument(null,{ui:{legend:'-1'}},{initialBackup:{language:'auto'}});
 await first.session.saveLocalState({layoutDraft:null,savedAt:7});
 const before=await first.session.state(),doc=first.session.getLocalDocument();
 const beforeInventory=await first.privateStore.inventory({maxFiles:100000,maxBytes:1<<30});
 const beforeEvents=(await first.privateStore.list('events')).length;
 const result=await first.session.compact();
 assert.ok(result.eventsRemoved>0,'old events removed');
 assert.equal(result.sequence,before.sequence);
 assert.ok(result.checkpoint.startsWith('checkpoints/'));
 const anchor=await first.privateStore.read(`events/${String(before.sequence).padStart(12,'0')}.json`,1<<20);
 assert.ok(anchor!==null,'device anchor event retained');
 assert.equal((await first.privateStore.list('events')).length,1);
 assert.equal((await first.privateStore.list('intents')).length,0);
 assert.equal((await first.privateStore.list('checkpoints')).length,1);
 const afterInventory=await first.privateStore.inventory({maxFiles:100000,maxBytes:1<<30});
 assert.ok(afterInventory.bytes<beforeInventory.bytes,'bytes shrank');
 assert.equal((await first.privateStore.list('blobs')).length,result.blobsKept);
 await first.session.close();
 const second=open(root);await second.session.open();
 const after=second.session.state();
 assert.equal(after.initialized,true);
 assert.deepEqual(after.accepted,before.accepted);
 assert.deepEqual(after.localState,before.localState);
 assert.equal(after.pending,null);
 assert.equal(after.sequence,before.sequence);
 assert.equal(after.head,before.head);
 assert.deepEqual(second.session.getLocalDocument(),doc);
 const again=await second.session.compact();
 assert.equal(again.eventsRemoved,0);
 assert.equal((await second.privateStore.list('checkpoints')).length,1);
 await second.session.close();
});

await test('compaction keeps a pending publication and resumes it after reopen',async()=>{
 const root=await fs.mkdtemp(path.join(BASE,'-')),first=open(root);
 await first.session.open();
 await first.session.initialize({localBaseline:empty,source:'explicit-empty'});
 await first.session.stage(author().prepareEdit(context(),change));
 const before=first.session.state();
 assert.ok(before.pending,'publication staged');
 const result=await first.session.compact();
 assert.ok(result.eventsRemoved>0,'journal replaced by a checkpoint');
 assert.equal((await first.privateStore.list('intents')).length,1,'pending intent is kept');
 assert.equal((await first.privateStore.list('events')).length,1,'device anchor kept');
 await first.session.close();
 const second=open(root);await second.session.open();
 const after=second.session.state();
 assert.equal(after.pending?.id,before.pending.id);
 assert.equal(after.sequence,before.sequence);
 assert.equal(after.head,before.head);
 assert.equal((await second.session.publish()).kind,'accepted');
 assert.equal(second.session.state().pending,null);
 await second.session.close();
});

await test('compaction is refused when the private store cannot delete',async()=>{
 const root=await fs.mkdtemp(path.join(BASE,'-')),target=open(root);
 const plain=target.privateStore,readOnly={read:(...args)=>plain.read(...args),create:(...args)=>plain.create(...args),
  list:(...args)=>plain.list(...args),inventory:(...args)=>plain.inventory(...args),acquire:(...args)=>plain.acquire(...args)};
 const session=createDurableSyncSession({privateStore:readOnly,sharedStore:target.sharedStore,vault,installation,createModel:factory()});
 await session.open();
 await session.initialize({localBaseline:empty,source:'explicit-empty'});
 await assert.rejects(()=>session.compact(),/persistence-compact-unavailable/);
});

await test('cleanup admission works while the soft budget is paused',async()=>{
 const store=testMemoryStore();
 const budget=createPrivateStoreBudget({store,limits:{softBytes:64,hardBytes:4096,softFiles:64,hardFiles:128,softEvents:16,hardEvents:32}});
 const release=await budget.store.acquire('owner');
 const seeded=await budget.recover(async()=>{await budget.store.create('blobs/x.json','x'.repeat(200));return 'seeded';});
 assert.equal(seeded.kind,'completed');
 assert.equal((await budget.inspect()).paused,true);
 const normal=await budget.run(async()=>'no');
 assert.equal(normal.kind,'held');assert.equal(normal.reason,'private-storage-budget');
 const cleaned=await budget.cleanup(async()=>{await budget.store.remove('blobs/x.json');return 'cleaned';});
 assert.equal(cleaned.kind,'completed');assert.equal(cleaned.value,'cleaned');
 assert.equal((await budget.inspect()).bytes,0);
 await assert.rejects(()=>budget.store.remove('blobs/x.json'),/admission-required/);
 await release();
});

console.log(`Private compact checks passed (${checks.length}): ${checks.join('; ')}`);
