export function createNoticeDedup({readLocal,writeLocal}){
 let stored=readLocal(),state;
 try{state=typeof stored==='string'?JSON.parse(stored):stored;if(state&&(state.version!==1||!Array.isArray(state.dismissed)||state.dismissed.length>64||!Array.isArray(state.suppressed)||state.suppressed.length>32))throw Error('notice-state');}
 catch{state={version:1,dismissed:[],suppressed:[],allSuppressed:true};}
 state??={version:1,dismissed:[],suppressed:[],allSuppressed:false};
 const key=p=>{if(!p||typeof p.vault!=='string'||typeof p.kind!=='string'||typeof p.revision!=='string'||p.revision.length>2048)throw Error('notice-problem');return JSON.stringify([p.vault,p.kind,p.revision]);};
 const save=()=>writeLocal(JSON.stringify(state));
 function suppress(vault){if(!state.suppressed.includes(vault))state.suppressed.push(vault);if(state.suppressed.length>32){state.suppressed=state.suppressed.slice(-32);state.allSuppressed=true;}}
 return {shouldAutoOpen(p){const k=key(p);return !state.allSuppressed&&!state.suppressed.includes(p.vault)&&!state.dismissed.includes(k);},
 dismiss(p){const k=key(p);if(state.dismissed.includes(k))return;state.dismissed.push(k);while(state.dismissed.length>64){const old=JSON.parse(state.dismissed.shift());suppress(old[0]);}save();},
 prune(activeKeys){if(!Array.isArray(activeKeys))throw Error('notice-active');const active=new Set(activeKeys);for(const k of state.dismissed)if(!active.has(k))suppress(JSON.parse(k)[0]);state.dismissed=state.dismissed.filter(k=>active.has(k));save();}};
}
