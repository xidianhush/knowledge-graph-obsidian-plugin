// Standalone synthetic diagnostic. Report each stage, including a second
// confirmation, without treating a blocked result as a passing acceptance test.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {buildGraph} from '../dist/pipeline.mjs';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createLayoutEditor,createLayoutModel,createLayoutStore} from '../dist/graph-core.mjs';
import {probeSchema3Snapshot} from '../src/sync/layout-prototype.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';

import {planLayoutRepair} from '../src/sync/layout-repair.mjs';
import {observeLayoutReview} from '../src/sync/review-state.mjs';

// These use fresh real models. Do not infer a rename from row positions alone.
function branchGuards(){
 const model=text=>{
  const graph=buildGraph({files:[{path:'Outline.md',text}],config:{include:['**']}});
  return createLayoutModel(graph.nodes,graph.meta.layout_root_radius);
 };
 const check=(before,after,expected)=>{
  const original=model(before),key=original.keys().find(k=>k.startsWith('["note",'));
  const {identity,...record}=original.capture(key,true);
  const source={schemaVersion:3,revision:1,groups:{[key]:record},structures:{[record.note]:identity}};
  const proposal=planLayoutRepair(source,()=>model(after));
  assert.equal(!!proposal,expected,before+' -> '+after);
 };
 const rename=(text,expected=false)=>check(text,text.replace('Root','Renamed'),expected);
 rename('# Root\n# End');
 rename('# Root\n## One\n# End');
 rename('# Root\n## One\n## One\n## Two\n# End');
 rename('# Root\n## One\n## Two\n# Root');
 const tree='# Root\n## One\n## Two\n# End';
 rename(tree,true);
 check(tree,tree.replace('Root','Renamed').replace('Two','New'),false);
 check(tree,tree.replace('Root','Renamed').replace('## Two','### Two'),false);
 check(tree,tree.replace('Root','Renamed').replace('One','One\nUpdated'),false);
}
branchGuards();

function nestedOutline(deep){
 const roots=['First','Second','Third','Fourth','Fifth','Sixth'];
 return roots.map((title,i)=>'# '+title+'\n'+Array.from({length:i===0?27:22},(_,j)=>
  (deep&&i===0&&j>=2?'### ':'## ')+(i>=4&&j===0?'Repeated':'Child '+i+'-'+j)+'\n').join('')).join('');
}

async function run(rename,ambiguous=false,interrupt=false,nested=false){
 const files=Array.from({length:120},(_,i)=>({
  path:(i<114?'Example/F'+(i%4)+'/S'+(Math.floor(i/4)%5)+'/':'Projects/')+i+'.md',
  text:'# First\nUnique paragraph\n# Second\n'+Array.from({length:i<64?26:25},(_,j)=>'# H'+j+'\n').join('')
 }));
 if(nested){
  // Keep the same total while one outline has six roots and 143 headings.
  files[1].text=nestedOutline(nested==='deep');
  for(let i=2;i<=6;i++)files[i].text=files[i].text.split('# H3\n')[0];
 }
 const d=await refreshDevice({files});
 try{
  const save=(include,options)=>{
   const {settings,pipeline}=structuredClone(d.active());
   pipeline.config.include=include;
   return d.host.saveSettings({settings,pipeline},options);
  };
  await d.host.startEasySync();
  assert.equal((await save(['Example/**'])).kind,'saved');
  const history=createScopedHistory(d.transport.adapter,d.host.state().selected.vault);
  const g=d.graph(),radius=g.meta.layout_root_radius;
  assert.equal(g.nodes.filter(n=>n.kind==='heading').length,3142);
  const model=createLayoutModel(g.nodes,radius),editor=createLayoutEditor(g.nodes,radius);
  let next=d.host.store.snapshot();
  async function move(node,dx){
   const key=model.groupKey(node.id);
   editor.begin(node.id);editor.move(node.x+dx,node.y+2);editor.commit();
   await createLayoutStore(next,async value=>{next=value;}).command({},'edit',key,model.capture(key));
   return key;
  }
  const folder=id=>g.nodes.find(n=>n.id==='Example/'+id);
  await move(folder('F0'),3);
  for(let i=0;i<4;i++){
   await move(folder('F'+i+'/S0'),4);
   await move(g.nodes.find(n=>n.path===files[i].path&&n.title==='Second'),2);
  }
  await d.host.saveLayout(next);await d.host.settled();
  assert.equal(Object.keys(d.host.scopeState().accepted.snapshot.groups).length,9);
  const changed=await move(folder('F0/S0'),-5);
  d.hook(step=>{if(step==='scoped:after-write'){d.hook(()=>{});d.invalidate();}});
  await d.host.saveLayout(next);await d.host.settled();
  const {pending:p,accepted:a}=d.host.scopeState(),initial=await history.scan();
  assert.equal(p.record.operation.changes.length,1);
  assert.equal(initial.records.length,a.recordRefs.length+1);
  assert.deepEqual(initial.records.find(r=>r.id===p.id),p.record);
  if(rename!==null)files[rename].text=files[rename].text.replace('First',nested?'Firsx':'Other');
  if(ambiguous)files[rename].text=files[rename].text.replace("Unique paragraph","Different paragraph");
  await d.reopen();await d.host.resumeEasySync();await d.host.settled();
  assert.equal(d.graph().nodes.filter(n=>n.kind==='heading').length,3142);
  const full=probeSchema3Snapshot(p.proposal,d.model);
  const observe=(scan,probe=full)=>observeLayoutReview({accepted:a,pending:p,scan,probe});
  const observed=observe(initial);
  assert.equal(observed.shared,'written');
  assert.equal(observed.local,'pending');
  assert.equal(observe(null).next,'inspect-history');
  assert.equal(observe(initial,null).next,'check-layout');
  assert.equal(observe({...initial,blockers:[{}]}).shared,'unknown');
  assert.equal(observe({...initial,canonicalFiles:new Map()}).next,'inspect-history');
  const prior=initial.records.filter(r=>r.id!==p.id);
  assert.equal(observe({...initial,records:prior},{ok:true}).next,'review-publication');
  const conflict={...p.record,intent:'structure'};
  assert.equal(observe({...initial,records:[...prior,conflict]}).shared,'conflict');
  assert.equal(observe({...initial,records:[...initial.records,{id:'peer'}]}).next,'inspect-history');
  const single=key=>{
   const group=p.proposal.groups[key],structures=group.note?{[group.note]:p.proposal.structures[group.note]}:{};
   return probeSchema3Snapshot({...p.proposal,groups:{[key]:group},structures},d.model).ok;
  };
  const compatible=Object.keys(p.proposal.groups).filter(single).length;
  const repaired={...p.proposal,...d.model().reconcile(structuredClone(p.proposal))};
  const repairProbe=probeSchema3Snapshot(repaired,d.model);
  if(nested){
   const [key,group]=Object.entries(p.proposal.groups).find(([,r])=>p.proposal.structures[r.note]?.length===143);
   const old=p.proposal.structures[group.note],now=repaired.structures[group.note];
   assert.equal(group.shape.length,6);
   const root=old.find((x,i)=>x.title!==now[i].title);
   assert.equal(old.filter((x,i)=>x.title!==now[i].title).length,1);
   assert.ok(root.evidence.startsWith('0:'));
   const children=old.filter(x=>x.parent===root.key);
   assert.equal(children.length,nested==='deep'?2:27);
   assert.equal(new Set(children.map(x=>x.title)).size,children.length);
   assert.equal(group.shape.filter((x,i)=>x.id!==repaired.groups[key].shape[i].id).length,1);
   assert.notEqual(group.structure,repaired.groups[key].structure);
   assert.equal(group.shape.filter((x,i)=>x.r!==repaired.groups[key].shape[i].r).length,0);
   assert.equal(old.filter((x,i)=>x.key!==now[i].key).length,28);
   assert.equal(old.filter((x,i)=>x.evidence!==now[i].evidence).length,0);
   assert.equal(now.length-new Set(now.map(x=>x.title)).size,1);
   assert.equal(compatible,8);
   assert.equal(repairProbe.ok,true);
  }
  if(rename===1&&!ambiguous&&!interrupt){
   const plan=planLayoutRepair(p.proposal,d.model);
   assert.ok(plan,'A unique renamed branch with a stable subtree should be reviewable');
   assert.equal(plan.affected.length,1);
   assert.ok(!plan.affected.includes(changed));
   // A matching set of coordinates is insufficient if two IDs trade places.
   const reject=mutate=>{
    const candidate=structuredClone(repaired);
    mutate(candidate);
    assert.equal(planLayoutRepair(p.proposal,()=>({...d.model(),reconcile:()=>candidate})),null);
   };
   reject(({groups})=>{
    const [a,b]=groups[changed].points;
    [a.x,b.x]=[b.x,a.x];[a.y,b.y]=[b.y,a.y];
   });
   reject(({groups})=>{delete groups[changed];});
   reject(({groups})=>{groups[changed].points.pop();});
   reject(({structures})=>{Object.values(structures)[0][0].evidence='0:0:0';});
  }
  const points=record=>record?.points.map(({x,y})=>[x,y]).sort(([x,y],[u,v])=>x-u||y-v);
  const unchanged=Object.entries(p.proposal.groups).filter(([key,g])=>
   isDeepStrictEqual(points(g),points(repaired.groups[key]))).length;
  const result={observed,rename,interrupt,nested,groups:9,compatible,changedGroupFits:single(changed),full,repairProbe,
   coordinatesUnchanged:unchanged,changedGroupExact:isDeepStrictEqual(p.proposal.groups[changed],repaired.groups[changed]),
   retained:Object.keys(repaired.groups).length,attempts:[]};
  for(let attempt=0;attempt<2;attempt++){
   d.host.setScopeEditing(true);
   const apply=()=>save(['Example/**','Projects/**'],{persistScope:true,expectedIntent:d.host.scopeState().scopeIntent?.id??null});
   const first=await apply(),step={save:first.reason??first.kind};
   if(first.reason==='publication-review-required'){
    if(rename===1&&!ambiguous){
     const cancel=await d.host.previewPublication();
     assert.ok(cancel.repair);
     d.host.discardReview(cancel.token);
     assert.equal((await d.host.confirmPublication(cancel.token)).kind,'held');
     assert.equal((await history.scan()).fingerprint,initial.fingerprint);
    }
    const review=await d.host.previewPublication();
    assert.equal(review.kind,'publication-review');
    if(nested==='deep'&&!interrupt){
     // The native event fires inside the write, but the coalesced observer
     // runs after the adapter returns, while the repair still needs acceptance.
     const adapter=d.transport.adapter,write=adapter.writeBinary;
     const epoch=d.host.state().externalEpoch;
     let noted=false;
     adapter.writeBinary=async function(path,bytes){
      await write.call(this,path,bytes);
      if(!path.includes('/scoped-v1/'))return;
      adapter.writeBinary=write;
      d.host.noteExternalChange({event:'create',path,folder:false});
      noted=true;
     };
     d.hook(step=>{
      if(step!=='scoped:after-write')return;
      d.hook(()=>{});
      assert.ok(noted);
      void d.host.observeExternalChanges();
      assert.equal(d.host.state().externalEpoch,epoch);
     });
    }
    if(interrupt)d.hook(async step=>{
     if(step!=='scoped:after-write')return;
     d.hook(()=>{});
     if(interrupt!=='late-event'){d.invalidate();return;}
     // A genuine notification arriving after I/O still invalidates admission.
     const current=await history.scan();
     const path=current.inventory.find(r=>!initial.inventory.some(t=>t.name===r.name)).name;
     void d.host.notifyExternalChange({event:'create',path,folder:false});
    });
    let confirmed=await d.host.confirmPublication(review.token);
    if(interrupt){
     assert.equal(confirmed.kind,'held');
     const successor=d.host.scopeState().pending;
     assert.equal(successor.repairedFrom,p.id);
     assert.equal((await history.scan()).records.length,initial.records.length+1);
     if(interrupt==='late-event'){
      await d.host.settled();
      assert.equal(confirmed.reason,'scoped-input-changed');
      assert.equal((await apply()).reason,'publication-review-required');
     }else{
      await d.reopen();await d.host.resumeEasySync();await d.host.settled();
     }
     d.host.setScopeEditing(true);
     assert.equal(d.host.scopeState().pending.id,successor.id);
     const retry=await d.host.previewPublication();
     assert.equal(retry.kind,'publication-review',retry.reason);
     assert.equal(retry.repair,null);
     assert.equal(retry.retryRepair,true);
     const written=(await history.scan()).fingerprint;
     confirmed=await d.host.confirmPublication(retry.token);
     assert.equal((await history.scan()).fingerprint,written);
     assert.equal((await history.scan()).records.length,initial.records.length+1);
    }
    step.confirm=confirmed.reason??confirmed.kind;
    if(rename===1&&!ambiguous){
     assert.equal(confirmed.kind,'accepted',confirmed.reason);
     assert.deepEqual(d.host.scopeState().accepted.snapshot.groups,repaired.groups);
     assert.equal(d.host.state().session.localState.layoutDraft,null);
    }
    if(confirmed.kind==='accepted'){
     const saved=await apply();step.retry=saved.reason??saved.kind;
    }
   }
   d.host.setScopeEditing(false);
   const s=d.host.scopeState();
   step.samePending=s.pending?.id===p.id;
   step.newRecords=(await history.scan()).records.length-initial.records.length;
   step.notes=s.accepted.graphBasis.files.length;
   result.attempts.push(step);
   if(!step.samePending)break;
  }
  assert.equal(result.changedGroupFits,true);
  if(rename===1&&!ambiguous){
   assert.equal(result.attempts[0].retry,'saved');
   assert.equal(result.attempts[0].newRecords,2);
   await d.reopen();await d.host.resumeEasySync();await d.host.settled();
   assert.equal(d.host.scopeState().accepted.graphBasis.files.length,120);
   assert.equal(Object.keys(d.host.scopeState().accepted.snapshot.groups).length,9);
   assert.equal(d.host.scopeIntent(),null);
   assert.equal(d.host.scopeState().pending,null);
   const peer=await refreshDevice({transport:d.transport,files});
   try{
    await peer.host.startEasySync();await peer.host.receive();
    assert.deepEqual(peer.host.scopeState().accepted.snapshot,d.host.scopeState().accepted.snapshot);
   }finally{await peer.close();}
  }else if(rename===8){
   assert.equal(observed.next,'verify-acceptance');
   assert.equal(result.attempts[0].retry,'saved');
   assert.equal(result.attempts[0].notes,120);
   assert.ok(!d.host.scopeState().scopeIntent);
  }else{
   assert.equal(compatible,8);
   assert.equal(observed.next,'inspect-groups');
   assert.equal(result.changedGroupExact,true);


   // No repeat confirmation when the written layout cannot be applied.
   assert.equal(result.attempts.length,2);
   for(const attempt of result.attempts){
    assert.equal(attempt.save,'scope-layout-blocked');
    assert.equal(attempt.confirm,undefined);
    assert.equal(attempt.samePending,true);
    assert.equal(attempt.newRecords,0);
    assert.equal(attempt.notes,114);
   }
   const intent=d.host.scopeState().scopeIntent;
   assert.ok(intent?.id);
   assert.equal((await d.host.previewPublication()).reason,'scope-layout-blocked');
   assert.equal((await save(['Example/**'],{persistScope:true,expectedIntent:null})).reason,'scope-intent-changed');
   await d.reopen();await d.host.resumeEasySync();await d.host.settled();
   assert.deepEqual(d.host.scopeState().scopeIntent,intent);
   assert.deepEqual(d.host.scopeIntent().config.include,['Example/**','Projects/**']);
   assert.deepEqual(d.active().pipeline.config.include,['Example/**']);
   assert.equal((await d.host.discardScopeIntent('stale')).reason,'scope-intent-changed');
   assert.equal((await d.host.discardScopeIntent(intent.id)).kind,'discarded');
   assert.equal(d.host.scopeIntent(),null);
   assert.equal((await history.scan()).records.length,initial.records.length);
   assert.deepEqual(d.host.scopeState().pending,p);
   assert.ok(d.host.state().session.localState.layoutDraft);
   assert.equal(observe(await history.scan()).next,'inspect-groups');
  }
  console.log(JSON.stringify(result));
  if(process.argv.includes('--require-progress')){
   const [first,second]=result.attempts;
   if(first.save==='scope-layout-blocked'){
    // The recovery path must have enabled a durable draft and a real discard.
    assert.equal(d.host.scopeIntent(),null);
    assert.equal(d.host.scopeState().pending.id,p.id);
    assert.equal((await history.scan()).fingerprint,initial.fingerprint);
    return;
   }
   assert.ok(!second||!isDeepStrictEqual(first,second),
    'Repeated confirmation made no progress and offered no recovery action');
  }
 }finally{await d.close();}
}
// Exercise interrupted and normal repair, ambiguous identity and compatible control.
await run(1,false,'late-event','deep');
await run(1,false,false,'deep');
await run(1,false,false,true);await run(1,false,true);await run(1);await run(1,true);await run(8);
