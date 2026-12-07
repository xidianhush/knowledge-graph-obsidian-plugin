import {validScopeProvenance} from './scope-join-policy.mjs';
// Pre-consent facts are local UI metadata, never authority or a device identity.
export function createPreScopeOrigin({app,pluginId,fresh=false}){
 const key=pluginId+':scope-pre-origin-v1';let raw=app.loadLocalStorage(key),state,failure,failed=false;
 try{state=raw==null?null:JSON.parse(raw);if(state&&(state.version!==1||typeof state.fresh!=='boolean'||!validScopeProvenance(state.provenance)||(state.boundInstallation!==null&&!/^[a-f0-9]{32}$/.test(state.boundInstallation??''))))state=null;}catch{state=null;}
 function healthy(){if(failed)throw failure;}
 function persist(next){
  healthy();const text=JSON.stringify(next);
  // Host storage APIs may swallow a failed write. This confirms visibility,
  // not a disk flush; failed updates cannot leave a usable pristine snapshot.
  try{app.saveLocalStorage(key,text);if(app.loadLocalStorage(key)!==text)throw Error('scope-origin-pre-write');}
  catch(error){failed=true;failure=error;throw error;}
  raw=text;state=next;
 }
 if(!state){state={version:1,fresh:raw==null&&fresh,boundInstallation:null,provenance:{version:1,scopeEdited:false,layoutEdited:false,restored:false,uncertain:!(raw==null&&fresh)}};if(fresh&&raw==null)persist(state);}
 function save(next){healthy();if(app.loadLocalStorage(key)!==raw)throw Error('scope-origin-pre-changed');persist(next);}
 return {state:()=>{healthy();return structuredClone(state);},mark(kind){save({...state,provenance:{...state.provenance,[kind]:true}});},bind(installation){save({...state,boundInstallation:installation});}};
}
export async function openScopeOrigin({app,pluginId,device,fresh=false,evidence=null}){
 const key=pluginId+':scope-origin-v1',name='scope-origin.json',realm='0'.repeat(32),installation=device.state().installation;
 let raw=app.loadLocalStorage(key),state;
 if(raw!=null){state=JSON.parse(await device.unseal(realm,name,raw,16384));if(state.version!==1||state.installation!==installation||typeof state.fresh!=='boolean'||typeof state.healthy!=='boolean'||!validScopeProvenance(state.provenance))throw Error('scope-origin-invalid');}
 else {if(evidence&&!validScopeProvenance(evidence.provenance))throw Error('scope-origin-invalid');const known=evidence??{fresh,provenance:{version:1,scopeEdited:false,layoutEdited:false,restored:false,uncertain:!fresh}};state={version:1,installation,fresh:known.fresh&&!known.boundInstallation,healthy:true,provenance:{...known.provenance,uncertain:known.provenance.uncertain||!!known.boundInstallation}};}
 let tail=Promise.resolve();
 const check=()=>{device.state();if(app.loadLocalStorage(key)!==raw)throw Error('scope-origin-changed');};
 async function persist(next){check();const sealed=await device.seal(realm,name,JSON.stringify(next));check();app.saveLocalStorage(key,sealed);if(app.loadLocalStorage(key)!==sealed)throw Error('scope-origin-write');raw=sealed;state=next;}
 if(raw==null)await persist(state);
 return {state:()=>{check();return structuredClone(state);},mark(kind){const work=tail.catch(()=>{}).then(()=>persist({...state,provenance:{...state.provenance,[kind]:true}}));tail=work;return work;},settled:()=>tail.catch(()=>{})};
}
