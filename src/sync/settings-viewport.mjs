// A settings redraw can briefly empty a scrolling ancestor. Preserve its viewport
// through synchronous DOM measurement, and never steal focus from a new dialog.
export function preserveSettingsViewport(container,render){
 const doc=container?.ownerDocument,positions=[],active=doc?.activeElement;
 for(let el=container;el;el=el.parentElement)positions.push([el,el.scrollTop,el.scrollLeft]);
 const page=doc?.scrollingElement;if(page&&!positions.some(([el])=>el===page))positions.push([page,page.scrollTop,page.scrollLeft]);
 const attrs=container?.contains(active)?[...active.attributes].filter(a=>/^data-(easy|sync)-/.test(a.name)):[],selection=typeof active?.selectionStart==='number'?[active.selectionStart,active.selectionEnd]:null;
 try{return render();}
 finally{
  const focus=doc?.activeElement;
  if(active&&!active.isConnected&&attrs.length&&(!focus||focus===doc.body||focus===doc.documentElement)){
   const selector=attrs.map(a=>'['+a.name+'='+JSON.stringify(a.value)+']').join(''),next=container.querySelector(selector);
   if(next&&!next.disabled){next.focus({preventScroll:true});if(selection&&typeof next.setSelectionRange==='function')try{next.setSelectionRange(...selection);}catch{}}
  }
  for(const [el,top,left]of positions){el.scrollTop=top;el.scrollLeft=left;}
 }
}
