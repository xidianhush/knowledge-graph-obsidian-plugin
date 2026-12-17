// Parsed-note reuse: unchanged files must not cross the worker boundary as text and
// must rebuild an identical payload; changed files must re-read and re-parse.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {buildGraph,buildGraphDetailed,pipelineConfig,selectGraphFiles} from '../dist/pipeline.mjs';

const config={include:['**']};
const files=[
  {path:'Sci/Physics/A.md',text:'# A\n\n[[B#Target]]\n\n## Sub\nbody'},
  {path:'Sci/Math/B.md',text:'# B\n\n### Target\nbody'},
  {path:'Sci/Math/C.md',text:'# C'},
];

// 1. First build: every note is parsed and reported back.
const first=buildGraphDetailed({files,config});
assert.equal(first.payload.meta.note_count,3);
assert.equal(first.parsed.length,3);
assert.deepEqual(JSON.parse(JSON.stringify(first.payload)),JSON.parse(JSON.stringify(buildGraph({files,config}))));

// 2. Second build with cached parses and no text: identical payload, nothing to parse.
const reuse=first.parsed.reduce((map,n)=>(map.set(n.rel,n),map),new Map());
const reusedInput={files:files.map(f=>({path:f.path,parsed:reuse.get(f.path)})),config};
const second=buildGraphDetailed(reusedInput);
assert.equal(second.parsed.length,0);
assert.deepEqual(JSON.parse(JSON.stringify(second.payload)),JSON.parse(JSON.stringify(first.payload)));

// 3. One text change: only that note is parsed, geometry reflects the new content.
const changed={files:files.map(f=>f.path==='Sci/Math/B.md'
  ? {path:f.path,text:'# B\n\n### Target\n\n#### Deeper\nplus [[C]]'}
  : (f.path==='Sci/Physics/A.md'?{path:f.path,parsed:reuse.get(f.path)}:null)),config};
changed.files=changed.files.filter(Boolean);
const third=buildGraphDetailed(changed);
assert.deepEqual(third.parsed.map(n=>n.rel),['Sci/Math/B.md']);
assert.ok(third.payload.nodes.some(n=>n.id==='Sci/Math/B#B/Target/Deeper'));

// 4. Host adapter: cached entries carry no text, a stale mtime re-reads the file.
const adapterCtx=vm.createContext({
  Error,Promise,Map,Set,Date,Array,AbortController,JSON,Number,Math,Object,
  pipelineConfig,selectGraphFiles,
  splitGraphFrontmatter:({text})=>{
    const lines=String(text).split('\n');let fm={},body=text;
    if(lines[0]?.trim()==='---'){const end=lines.indexOf('---',1);if(end>0){fm=Object.fromEntries(lines.slice(1,end).map(line=>line.split(':').map(s=>s.trim())));body=lines.slice(end+1).join('\n');}}
    return {frontmatter:fm,body};
  },
  parseYaml:()=>({}),PIPELINE_WORKER_SOURCE:'test',kgT:key=>key,
  buildGraphAsync:async(input,options)=>buildGraphAsyncStub(input,options),
  buildGraphAsyncStub:async(input,{parsedOut})=>{
    const result=buildGraphDetailed(input);
    if(parsedOut)parsedOut.push(...result.parsed);
    return result.payload;
  },
});
vm.runInContext(await fs.readFile(new URL('../src/adapters/vault-pipeline.js',import.meta.url),'utf8')+
  '\nglobalThis.buildVaultGraph=buildVaultGraph;',adapterCtx);

const texts=new Map([['Sci/Physics/A.md','# A\n[[B]]'],['Sci/Math/B.md','# B']]);
const stats=new Map([['Sci/Physics/A.md',{mtime:1,size:11}],['Sci/Math/B.md',{mtime:2,size:3}]]);
const host={pipelineSettings:{},pipelineResources:{active:0,started:0,stopped:0},app:{vault:{
  getName:()=>'synthetic',
  getMarkdownFiles:()=>[...texts.keys()].map(path=>({path,stat:stats.get(path)})),
  cachedRead:async file=>{readCount++;return texts.get(file.path);},
}}};
let readCount=0,sent=[];
const win={Blob:class{},URL:{createObjectURL:()=>'blob:test',revokeObjectURL:()=>{}},setTimeout,
  Worker:class{
    terminate(){}
    postMessage(input){
      sent.push(input.files.map(f=>({path:f.path,hasText:typeof f.text==='string'&&f.text!=='',hasParsed:!!f.parsed})));
      queueMicrotask(()=>{const result=buildGraphDetailed(input);this.onmessage({data:{payload:result.payload,parsed:result.parsed}});});
    }
  }};

const firstPayload=await adapterCtx.buildVaultGraph(host,win,new AbortController().signal,()=>{});
assert.equal(readCount,2);
assert.deepEqual(sent[0].map(f=>f.hasText),[true,true]);

const secondPayload=await adapterCtx.buildVaultGraph(host,win,new AbortController().signal,()=>{});
assert.equal(readCount,2,'unchanged notes must not be re-read');
assert.deepEqual(sent[1].map(f=>f.hasText),[false,false]);
assert.deepEqual(sent[1].map(f=>f.hasParsed),[true,true]);
assert.deepEqual(JSON.parse(JSON.stringify(secondPayload)),JSON.parse(JSON.stringify(firstPayload)));

stats.set('Sci/Math/B.md',{mtime:3,size:4});
texts.set('Sci/Math/B.md','# B\n## New');
await adapterCtx.buildVaultGraph(host,win,new AbortController().signal,()=>{});
assert.equal(readCount,3,'a changed mtime must re-read the note');
assert.deepEqual(sent[2].map(f=>f.hasText),[false,true]);
console.log('PIPELINE_PARSE_CACHE_CHECK: parsed-note reuse, identical payload, per-note re-parse and mtime invalidation passed');
