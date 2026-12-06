import assert from 'node:assert/strict';
let api=null;try{api=await import('../src/sync/scope-join-policy.mjs');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
assert.ok(api,'shared scope join policy must exist');
const {classifyLocalScopeWork:classify,decideScopeJoin:join}=api;
const fresh={installation:'a'.repeat(32),fresh:true,healthy:true,provenance:{version:1,scopeEdited:false,layoutEdited:false,restored:false,uncertain:false},draft:false,pending:false};
assert.equal(classify(fresh).kind,'pristine');
for(const key of ['scopeEdited','layoutEdited','restored','uncertain'])assert.notEqual(classify({...fresh,provenance:{...fresh.provenance,[key]:true}}).kind,'pristine');
assert.equal(classify({...fresh,fresh:false,provenance:null}).kind,'unknown');
assert.equal(classify({...fresh,healthy:false}).kind,'unknown');
const args={localWork:classify(fresh),discovery:{candidates:1,verified:true},sharedPlan:{kind:'candidate'},localEquivalent:{scope:false,layout:false,noPending:true}};
assert.equal(join(args).kind,'adopt','pristine second device follows PC custom scope without publishing defaults');
assert.equal(join({...args,localWork:{kind:'worked'}}).kind,'review');
assert.equal(join({...args,localWork:{kind:'unknown'},localEquivalent:{scope:true,layout:false,noPending:true}}).kind,'review');
assert.equal(join({...args,localWork:{kind:'worked'},localEquivalent:{scope:true,layout:true,noPending:true}}).kind,'adopt');
assert.equal(join({...args,discovery:{candidates:2,verified:true}}).kind,'review');
assert.equal(join({...args,sharedPlan:{kind:'waiting'}}).kind,'wait');
assert.equal(join({...args,sharedPlan:{kind:'layout-review'}}).kind,'review');
assert.equal(join({...args,discovery:{candidates:0,verified:true},sharedPlan:{kind:'empty'}}).kind,'initialize');
console.log('Scope join policy: pristine, protected work, copied state, pending, multiple sources and incomplete history passed.');

assert.equal(classify({...fresh,provenance:{version:1}}).kind,'unknown','incomplete provenance is never pristine');
const {createPreScopeOrigin,openScopeOrigin}=await import('../src/sync/scope-origin.mjs');
const local=new Map([['p:scope-pre-origin-v1',JSON.stringify({version:1,fresh:true,provenance:{version:1}})]]);
const app={loadLocalStorage:k=>local.get(k)??null,saveLocalStorage:(k,v)=>local.set(k,v)};
assert.equal(createPreScopeOrigin({app,pluginId:'p',fresh:false}).state().fresh,false,'malformed pre-consent origin cannot retain fresh privilege');
const device={state:()=>({installation:fresh.installation}),seal:async(_v,_n,s)=>s,unseal:async(_v,_n,s)=>s};
local.set('p:scope-origin-v1',JSON.stringify({...fresh,version:1,provenance:{version:1}}));
await assert.rejects(()=>openScopeOrigin({app,pluginId:'p',device}),/origin-invalid/);
