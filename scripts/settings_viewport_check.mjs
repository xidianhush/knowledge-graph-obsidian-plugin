import assert from 'node:assert/strict';
import {preserveSettingsViewport} from '../src/sync/settings-viewport.mjs';
let passed=0;
function fixture(){
 const doc={body:{},documentElement:{},activeElement:null},outer={scrollTop:300,scrollLeft:4,parentElement:null},container={ownerDocument:doc,parentElement:outer,scrollTop:120,scrollLeft:2,contains:()=>true,querySelector:()=>next};
 doc.scrollingElement=outer;const active={attributes:[{name:'data-easy-toggle',value:'true'}],isConnected:true};
 const next={disabled:false,focus(options){assert.equal(options.preventScroll,true);doc.activeElement=this;},setSelectionRange(){throw Error('not a text input');}};
 doc.activeElement=active;return {doc,outer,container,active,next};
}
{
 const f=fixture();const value=preserveSettingsViewport(f.container,()=>{f.active.isConnected=false;f.doc.activeElement=f.doc.body;f.container.scrollTop=0;f.outer.scrollTop=0;return 42;});
 assert.equal(value,42);assert.equal(f.container.scrollTop,120);assert.equal(f.outer.scrollTop,300);assert.equal(f.doc.activeElement,f.next);passed++;
}
{
 const f=fixture(),modal={};preserveSettingsViewport(f.container,()=>{f.active.isConnected=false;f.doc.activeElement=modal;f.outer.scrollLeft=0;});
 assert.equal(f.doc.activeElement,modal);assert.equal(f.outer.scrollLeft,4);passed++;
}
{
 const f=fixture();assert.throws(()=>preserveSettingsViewport(f.container,()=>{f.container.scrollTop=0;throw Error('draw-failed');}),/draw-failed/);
 assert.equal(f.container.scrollTop,120);assert.equal(f.doc.activeElement,f.active);passed++;
}
console.log(JSON.stringify({passed}));
