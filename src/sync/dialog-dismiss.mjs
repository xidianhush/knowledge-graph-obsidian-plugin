export function createDialogDismiss({close,onCancel=()=>{}}){
 let busy=false,requested=false,committed=false,closed=false;
 function finish(){if(closed)return false;closed=true;if(!committed)onCancel();close();return true;}
 return {beginCommit(){if(closed||busy)return false;busy=true;return true;},markCommitted(){committed=true;},
 requestClose(){if(closed)return false;if(busy){requested=true;return false;}return finish();},
 endCommit(){busy=false;if(requested)return finish();return false;},
 state:()=>({busy,requested,committed,closed})};
}
export function installDialogDismiss(modal,{label,isBusy=()=>false}={}){
 if(modal.kgDismiss)return modal.kgDismiss;
 const original=modal.close.bind(modal),control=createDialogDismiss({close:original});
 modal.close=()=>{if(isBusy()&&!control.state().busy)control.beginCommit();return control.requestClose();};
 const root=modal.modalEl,doc=root?.ownerDocument??modal.contentEl?.ownerDocument;
 if(doc&&root?.append){let button=root.querySelector?.('.modal-close-button, [data-kg-dialog-close]');if(!button){button=doc.createElement('button');button.type='button';button.textContent='×';button.dataset.kgDialogClose='true';button.style.cssText='position:absolute;top:4px;right:4px;z-index:2;';button.addEventListener('click',()=>modal.close());root.append(button);}
  button.setAttribute('aria-label',label??'Close');button.style.minWidth='44px';button.style.minHeight='44px';button.style.lineHeight='1';}
 modal.kgDismiss={finish:()=>{if(!isBusy())control.endCommit();},state:control.state};
 return modal.kgDismiss;
}
