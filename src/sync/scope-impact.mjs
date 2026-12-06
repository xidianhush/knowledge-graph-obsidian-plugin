export function summarizeScopeImpact({currentNodes,nextNodes,issues=[]}){
 const index=nodes=>new Map(nodes.map(n=>[n.id,n.kind]));
 const before=index(currentNodes),after=index(nextNodes),added={folder:0,note:0,heading:0},hidden={folder:0,note:0,heading:0};
 for(const [id,kind]of before)if(!after.has(id)&&Object.hasOwn(hidden,kind))hidden[kind]++;
 for(const [id,kind]of after)if(!before.has(id)&&Object.hasOwn(added,kind))added[kind]++;
 return {added,hidden,issues:structuredClone(issues),localEstimate:true};
}
export function createScopeImpactPreview({buildGraph,getEpoch}){
 let serial=0,controller=null;
 return {async preview(draft,{signal}={}){controller?.abort();controller=new AbortController();const own=controller,token=++serial,epoch=getEpoch(),cancel=()=>own.abort();signal?.addEventListener('abort',cancel,{once:true});
  try{if(signal?.aborted)own.abort();const result=await buildGraph(draft,{signal:own.signal});if(own.signal.aborted||serial!==token)throw Error('scope-preview-cancelled');if(getEpoch()!==epoch)throw Error('scope-preview-changed');return summarizeScopeImpact(result);}
  finally{signal?.removeEventListener('abort',cancel);}},
 cancel(){serial++;controller?.abort();}
 };
}
