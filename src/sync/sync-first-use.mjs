// Local presentation lifecycle only; explicit enable retains existing host authorization.
export function createSyncOnboarding({initialData,hadConnection=false,hadAuthorization=false,host}){
 const eligible=initialData==null&&!hadConnection&&!hadAuthorization,listeners=new Set();
 let shown=false,visible=false,busy=false,progress=false,error=null,closed=false;
 const emit=()=>{if(!closed)for(const fn of [...listeners])try{fn();}catch{}};
 const unsubscribe=host.subscribe(emit);
 const state=()=>{const easy=host.easySyncState(),enabled=!!easy.authorization.enabled,complete=enabled&&easy.phase==='active'&&['clean','written'].includes(easy.reason)&&!host.state().attention;
  return {visible:!closed&&visible&&!complete,busy,progress:progress||enabled,error,enabled};};
 return {state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
  async show(){if(closed||!eligible||shown)return;shown=true;visible=true;emit();try{await host.saveUi('syncOnboarding','shown');}catch(e){error=String(e?.message??e);}finally{emit();}},
  async enable(){if(closed||busy||!visible)return {kind:'held',reason:'onboarding-inactive'};busy=true;error=null;emit();try{const result=await host.startEasySync();progress=!!host.easySyncState().authorization.enabled;return result;}catch(e){error=String(e?.message??e);return {kind:'held',reason:error};}finally{busy=false;emit();}},
  async dismiss(){if(closed||busy)return;visible=false;emit();try{await host.saveUi('syncOnboarding','dismissed');}catch(e){error=String(e?.message??e);}finally{emit();}},
  hide(){visible=false;emit();},close(){closed=true;visible=false;unsubscribe();listeners.clear();}
 };
}
