import assert from 'node:assert/strict';
import {buildGraph} from '../dist/pipeline.mjs';
const files=[{path:'S/A.md',text:'# Keep\n[[B]]\n# Hide\n## Child\n[[B#Target]]\n# Last\n'},{path:'S/B.md',text:'# Target\n'}];
const old=buildGraph({files,config:{include:['**']}});
const hidden=buildGraph({files,config:{include:['**'],exclude_rules:[{kind:'heading',path:'S/A.md',headingPath:['Hide'],occurrence:1}]}});
assert.equal(hidden.nodes.some(n=>n.id==='S/A#Hide'),false,'selected heading is hidden');
assert.equal(hidden.nodes.some(n=>n.id==='S/A#Hide/Child'),false,'descendants are hidden');
assert.ok(hidden.nodes.some(n=>n.id==='S/A#Keep'));assert.ok(hidden.nodes.some(n=>n.id==='S/A#Last'));
assert.deepEqual(hidden.edges.filter(e=>e.origin==='wiki').map(e=>[e.s,e.t,e.hits]),[['S/A#Keep','S/B',1]],'only the visible section retains its link');
assert.ok(hidden.edges.every(e=>hidden.nodes.some(n=>n.id===e.s)&&hidden.nodes.some(n=>n.id===e.t)));
const literal=buildGraph({files:[...files,{path:'Other/A.md',text:'# X'}],config:{include:['**'],exclude_rules:[{kind:'note',path:'S/A.md'}]}});
assert.equal(literal.nodes.some(n=>n.id==='S/A'),false);assert.ok(literal.nodes.some(n=>n.id==='Other/A'));
assert.deepEqual(buildGraph({files,config:{include:['**'],exclude_rules:[]}}),old);
console.log('Exclusion subtree, literal file, graph edges and empty-rule compatibility passed');

// Original-path rules survive remap and do not misattribute hidden-section links.
const remapped=buildGraph({files,config:{include:['**'],remap:[{from:'S',to:'Mapped'}],exclude_rules:[{kind:'heading',path:'S/A.md',headingPath:['Hide'],occurrence:1}]}});
assert.equal(remapped.nodes.some(n=>n.id==='Mapped/A#Hide'),false);
assert.ok(remapped.nodes.some(n=>n.id==='Mapped/A#Last'));
const folder=buildGraph({files,config:{include:['**'],exclude_rules:[{kind:'folder',path:'S'}]}});assert.equal(folder.nodes.length,0);
import fs from 'node:fs';import vm from 'node:vm';
import {createPrivateConfigProjection} from '../src/sync/private-config-prototype.mjs';
const context=vm.createContext({structuredClone,require:()=>({PluginSettingTab:class{},Setting:class{}})});
vm.runInContext(['src/i18n.js','src/i18n.obsidian.js','src/pipeline/defaults.js','src/pipeline/input.js','src/settings.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n')+'\nthis.api={validateGraphSettings,kgHeadingExclusionRule,kgHeadingExclusionTarget,parseGraphNote,pipelineConfig,selectGraphFiles};',context);
const validate=v=>JSON.parse(JSON.stringify(context.api.validateGraphSettings(v)));
const legacy=validate({pipeline:{config:{include:['S/**'],exclude:['**/Private/**'],exclude_notes:['Old']}},unknown:{keep:42},ui:{keep:'yes'}});
assert.equal(Object.hasOwn(legacy.pipeline.config,'exclude_rules'),false);assert.deepEqual(validate(legacy),legacy);
assert.equal(Object.hasOwn(validate({}).pipeline.config,'exclude_rules'),false);
const doc={version:1,effective:legacy,externalBase:{settings:legacy.settings,pipeline:legacy.pipeline},external:null};
const session={state:()=>({accepted:{fingerprint:'f'.repeat(64),snapshot:{schemaVersion:3,revision:0,groups:{},structures:{}}}}),getLocalDocument:()=>({version:'v',data:doc}),compareAndSetLocalDocument(){throw Error('Unexpected write');},getLocalDocumentBackup(){},readLocalDocumentVersion(){},listLocalDocumentVersions(){}};
const projection=createPrivateConfigProjection({session,validateSettings:validate,getExternalEpoch:()=>0});assert.equal((await projection.open()).kind,'opened');
for(const rule of [{kind:'note',path:'../Outside.md'},{kind:'note',path:'C:/Secret.md'},{kind:'heading',path:'S/A.md',headingPath:[],occurrence:1}])assert.throws(()=>validate({pipeline:{config:{exclude_rules:[rule]}}}));
const cfg=context.api.pipelineConfig({include:['**']});const file=context.api.selectGraphFiles([{path:'D.md',text:'# Same\n## Child\n# Same\n## Child'}],cfg).files[0];
const note=context.api.parseGraphNote(file),rule=JSON.parse(JSON.stringify(context.api.kgHeadingExclusionRule(note,note.headings[2])));
assert.ok(rule.guard);assert.equal(context.api.kgHeadingExclusionTarget(note,rule).heading.id,'D#Same~2');
const changed=context.api.parseGraphNote({...file,text:'# Added\n'+file.text});assert.equal(context.api.kgHeadingExclusionTarget(changed,rule).reason,'ambiguous');
console.log('Original path/remap, empty graph, legacy private document cold-open, validation and duplicate guard passed');

const golden=JSON.parse(fs.readFileSync('tests/fixtures/exclusion-legacy-payload.json','utf8'));assert.deepEqual(JSON.parse(JSON.stringify(buildGraph(golden.input))),golden.payload);
const {buildGraphAsync}=await import('../dist/pipeline.mjs');const asyncResult=await buildGraphAsync({files,config:{include:['**'],exclude_rules:[{kind:'heading',path:'S/A.md',headingPath:['Hide'],occurrence:1}]}},{signal:new AbortController().signal,yieldTask:async()=>{}});assert.deepEqual(asyncResult,hidden);
console.log('Golden graph with precise links and legacy geometry matched; async exclusion pipeline matches synchronous output');

// testMarkerOnlyHeadingIsEmpty: skip empty ATX closing markers without changing other parser contracts.
const markerOnly=context.api.parseGraphNote({id:'Empty',rel:'Empty.md',text:'# \n# #\n## ##\n### # #\n'});
assert.equal(markerOnly.headings.length,0,'marker-only headings must not create hash-named nodes');
const nonEmptyHashes=context.api.parseGraphNote({id:'Hash',rel:'Hash.md',text:'# C#\n# Hash#Word\n'});
assert.deepEqual(JSON.parse(JSON.stringify(nonEmptyHashes.headings.map(h=>h.title))),['C','Hash#Word'],'unrelated historical nonempty hash semantics unchanged');
console.log('Marker-only empty headings skipped; existing nonempty and duplicate branch behavior preserved');