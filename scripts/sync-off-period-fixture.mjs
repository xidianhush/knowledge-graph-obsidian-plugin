export async function setupOffPeriod(qa){
 const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;window.same=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
 window.offsettle=async()=>{await new Promise(r=>setTimeout(r,1400));for(const p of Object.values(qa.plugins))await p.syncHost.settled();};
 window.reopen=async()=>{const old=qa.plugins.mobile,app=qa.apps.mobile;old.onunload();await old.unifiedClose?.();for(const dispose of old.domRefs)dispose();app.leaves=[];document.querySelector('#mobile-graph').replaceChildren();const next=qa.plugins.mobile=new old.constructor(app,old.manifest);await next.onload();await next.openGraph('vault',true);for(let i=0;i<400&&app.leaves[0]?.view.contentEl.dataset.smokeReady!=='true';i++)await new Promise(r=>setTimeout(r,10));await offsettle();next.settingTab.display();};
 window.trace=[];window.snap=label=>{const h=qa.plugins.mobile.syncHost,s=h.state(),r=qa.apps.mobile.leaves[0].view.graph.renderer;const v={label,attention:s.attention,draft:s.session.localState?.layoutDraft,store:h.store.snapshot(),accepted:h.scopeState().accepted,pending:h.scopeState().pending,points:r.NODES.filter(n=>n.path==='Welcome.md'||n.kind==='folder').map(n=>[n.id,n.x,n.y])};trace.push(v);return v;};
 await qa.enable();await qa.plugins.mobile.syncHost.stopEasySync();await offsettle();
 const h=qa.plugins.mobile.syncHost,R=qa.apps.mobile.leaves[0].view.graph.renderer,{createLayoutEditor}=await import('/dist/graph-core.mjs'),shape=R.layoutModel.capture('root',true).shape,n=R.NODES.find(n=>n.kind==='folder'),radius=n.r/shape.find(s=>JSON.parse(s.id)[0]==='folder').r;
 const editor=createLayoutEditor(R.NODES,radius),welcome=R.NODES.find(n=>n.path==='Welcome.md');
 const error=editor.begin(welcome.id);if(error)throw Error(error);
 const start=Math.atan2(welcome.y,welcome.x),distance=Math.hypot(welcome.x,welcome.y);
 for(let i=1;i<=80;i++){const angle=start+Math.PI*.8*i/80;for(let j=0;j<3;j++)editor.move(distance*Math.cos(angle),distance*Math.sin(angle));}editor.commit();
 await h.store.command({},'edit','root',R.layoutModel.capture('root'));await offsettle();snap('off-draft');
 if(!(welcome.x<n.x&&welcome.y<n.y))throw Error('Fixture upper-left: '+JSON.stringify({radius,welcome:[welcome.x,welcome.y],folder:[n.x,n.y]}));
 window.savedGroups=structuredClone(h.store.snapshot().groups);
 const p=qa.plugins.pc,d=structuredClone(p.savedData);d.pipeline.config.exclude_rules=[];await p.saveGraphSettings(d);await offsettle();
 await qa.plugins.mobile.syncHost.startEasySync();await offsettle();snap('reenabled');
}
