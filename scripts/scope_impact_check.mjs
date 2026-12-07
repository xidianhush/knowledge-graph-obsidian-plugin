import assert from 'node:assert/strict';
let api=null;try{api=await import('../src/sync/scope-impact.mjs');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
assert.ok(api,'scope impact summary must exist');
const before=[{id:'F',kind:'folder'},{id:'F/A',kind:'note'},{id:'F/A#One',kind:'heading'},{id:'F/A#One/Child',kind:'heading'}];
const after=[{id:'F',kind:'folder'},{id:'F/B',kind:'note'}];
const summary=api.summarizeScopeImpact({currentNodes:before,nextNodes:after,issues:[{reason:'ambiguous'}]});
assert.deepEqual(summary.added,{folder:0,note:1,heading:0});assert.deepEqual(summary.hidden,{folder:0,note:1,heading:2});
assert.deepEqual(api.summarizeScopeImpact({currentNodes:[...before,before[1]],nextNodes:[]}).hidden,{folder:1,note:1,heading:2},'overlap counts identities once');
assert.equal(summary.issues.length,1);
let epoch=0,finish;const preview=api.createScopeImpactPreview({getEpoch:()=>epoch,buildGraph:()=>new Promise(r=>finish=r)});
const first=preview.preview({include:['**']});epoch++;finish({currentNodes:before,nextNodes:after});await assert.rejects(()=>first,/changed|cancel/);
console.log('Scope impact counts unique folder/note/heading identities, whole branches, empty results and stale preview rejection.');

const fs=await import('node:fs'),vm=await import('node:vm');
const ctx=vm.createContext({structuredClone,AbortController,TextEncoder,TextDecoder,setTimeout,console,parseYaml:()=>({})});
vm.runInContext(['src/pipeline/defaults.js','src/pipeline/input.js','src/pipeline/graph.js','src/adapters/vault-pipeline.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n')+'\nthis.makePreview=typeof createVaultScopePreview===\"function\"?createVaultScopePreview:null;',ctx);
assert.equal(typeof ctx.makePreview,'function','native scope preview must reuse the real parser/exclusion engine');
let noteEpoch=0,reads=0;const notes=[{path:'S/A.md',text:'# Keep\n# Hide\n## Child\n'},{path:'S/B.md',text:'# Other\n'},{path:'Utilities/API Key.md',text:'never read'}];
const plugin={pipelineSettings:{config:{include:['**']}},syncHost:{scopeFilesEpoch:()=>noteEpoch},app:{vault:{getMarkdownFiles:()=>notes,cachedRead:async f=>{assert.notEqual(f.path,'Utilities/API Key.md');reads++;return f.text;}}}};
const native=ctx.makePreview(plugin,{setTimeout,performance});
const branch=await native.preview({include:['**'],exclude_rules:[{kind:'heading',path:'S/A.md',headingPath:['Hide'],occurrence:1}]});
assert.equal(api.summarizeScopeImpact(branch).hidden.heading,2);assert.equal(reads,2);
await native.preview({include:['S/A.md']});assert.equal(reads,2,'draft changes reuse parsed note snapshot instead of full rescans');
noteEpoch++;await native.preview({include:['S/A.md']});assert.equal(reads,4,'actual note changes invalidate the snapshot');native.cancel();
console.log('Native preview uses production parsing, excludes forbidden reads, caches draft-only changes and invalidates on note epoch.');