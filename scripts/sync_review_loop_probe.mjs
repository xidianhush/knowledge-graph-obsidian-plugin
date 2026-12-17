// Standalone synthetic diagnostic. Report each stage, including a second
// confirmation, without treating a blocked result as a passing acceptance test.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {refreshDevice} from './sync-structure-refresh-helpers.mjs';
import {createLayoutEditor,createLayoutModel,createLayoutStore} from '../dist/graph-core.mjs';
import {probeSchema3Snapshot} from '../src/sync/layout-prototype.mjs';
import {createScopedHistory} from '../src/sync/scoped-transport.mjs';

async function run(rename){
 const files=Array.from({length:120},(_,i)=>({
  path:(i<114?'Example/F'+(i%4)+'/S'+(Math.floor(i/4)%5)+'/':'Projects/')+i+'.md',
  text:'# First\nUnique paragraph\n# Second\n'+Array.from({length:i<64?26:25},(_,j)=>'# H'+j+'\n').join('')
 }));
 const d=await refreshDevice({files});
 try{
  const save=include=>{
   const {settings,pipeline}=structuredClone(d.active());
   pipeline.config.include=include;
   return d.host.saveSettings({settings,pipeline});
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
  if(rename!==null)files[rename].text=files[rename].text.replace('First','Other');
  await d.reopen();await d.host.resumeEasySync();await d.host.settled();
  assert.equal(d.graph().nodes.filter(n=>n.kind==='heading').length,3142);
  const full=probeSchema3Snapshot(p.proposal,d.model);
  const single=key=>{
   const group=p.proposal.groups[key],structures=group.note?{[group.note]:p.proposal.structures[group.note]}:{};
   return probeSchema3Snapshot({...p.proposal,groups:{[key]:group},structures},d.model).ok;
  };
  const compatible=Object.keys(p.proposal.groups).filter(single).length;
  const repaired={...p.proposal,...d.model().reconcile(structuredClone(p.proposal))};
  const repairProbe=probeSchema3Snapshot(repaired,d.model);
  const points=record=>record?.points.map(({x,y})=>[x,y]).sort(([x,y],[u,v])=>x-u||y-v);
  const unchanged=Object.entries(p.proposal.groups).filter(([key,g])=>
   isDeepStrictEqual(points(g),points(repaired.groups[key]))).length;
  const result={rename,groups:9,compatible,changedGroupFits:single(changed),full,repairProbe,
   coordinatesUnchanged:unchanged,changedGroupExact:isDeepStrictEqual(p.proposal.groups[changed],repaired.groups[changed]),
   retained:Object.keys(repaired.groups).length,attempts:[]};
  for(let attempt=0;attempt<2;attempt++){
   d.host.setScopeEditing(true);
   const apply=()=>save(['Example/**','Projects/**']);
   const first=await apply(),step={save:first.reason??first.kind};
   if(first.reason==='publication-review-required'){
    const review=await d.host.previewPublication();
    assert.equal(review.kind,'publication-review');
    const confirmed=await d.host.confirmPublication(review.token);
    step.confirm=confirmed.reason??confirmed.kind;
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
  console.log(JSON.stringify(result));
 }finally{await d.close();}
}
// Rename in an untouched note, then in a note with a previously saved group.
for(const rename of [8,1])await run(rename);
