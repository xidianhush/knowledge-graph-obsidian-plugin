import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildKnowledgeMapUnified } from './bundle-sync-host.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const output = path.join(root, 'dist');
const template = read('upstream/template.html');
let css = template.match(/<style>([\s\S]*?)<\/style>/)[1]
  .replace(':root', ':host').replace('html, body', '.kg-surface').replace(/^  body\s*\{/m, '  .kg-surface {')
  .replace(/position:\s*fixed/g, 'position: absolute')
  .replace(/(\d)(vw|vh)\b/g, (_, n, unit) => n + (unit === 'vw' ? 'cqw' : 'cqh'));
css += '\n:host { display:block; width:100%; height:100%; color-scheme:dark; }\n.kg-surface { position:relative; width:100%; height:100%; container-type:size; outline:none; }\n';
css += read('src/host.css');
const html = template.match(/<body>([\s\S]*?)<script>/)[1]
  .replaceAll('__PAGE_TITLE__', 'Knowledge Map').replaceAll('__GENERATED__', '');
// i18n 引擎与各域字典必须排在所有使用 kgT() 的源码之前；main.js、graph-core.mjs
// （renderer 用文案）与 browser.mjs（adapters 用文案）三份产物各自含一份。
const i18n = ['src/i18n.js', 'src/i18n.core.js', 'src/i18n.ui.js', 'src/i18n.hud.js', 'src/i18n.obsidian.js'].map(read).join('\n');
const core = i18n + '\n' + ['src/core/payload.js', 'src/core/layout-edit.js', 'src/core/layout-state.js', 'src/core/renderer.js', 'src/core/graph-core.js'].map(read).join('\n');
const pipeline = ['defaults','input','layout','graph','palette','build','encode'].map(name => read('src/pipeline/' + name + '.js')).join('\n');
const workerSource = pipeline + '\nself.onmessage = event => { try { const result=buildGraphDetailed(event.data); self.postMessage({payload:result.payload,parsed:result.parsed}); } catch(error) { self.postMessage({error:error.message}); } };';
const adapters = [
  'const GRAPH_CSS = ' + JSON.stringify(css) + ';',
  'const GRAPH_HTML = ' + JSON.stringify(html) + ';',
  ...['src/adapters/canvas-platform.js', 'src/adapters/hud-scope.js', 'src/adapters/hud.js', 'src/adapters/browser.js'].map(read),
].join('\n');
export const graphHostBundle = '// Shared graph pipeline and GraphCore; host APIs stay in adapters.\n' + pipeline + '\n' + core + '\n' + adapters + '\nconst PIPELINE_WORKER_SOURCE = ' + JSON.stringify(workerSource) + ';\n' + read('src/adapters/vault-pipeline.js') + '\n' + read('src/adapters/obsidian-native.js') + '\n' + read('src/settings.js') + '\n' + read('src/plugin.js');

function build() {
  const {main:bundle}=buildKnowledgeMapUnified(root,graphHostBundle);
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'main.js'), bundle);
  fs.writeFileSync(path.join(output, 'graph-core.mjs'), core + '\nexport { GraphCore, decodeGraphPayload, createLayoutEditor, createLayoutModel, createLayoutStore };\n');
  fs.writeFileSync(path.join(output, 'pipeline.mjs'), pipeline + '\nexport { buildGraph, buildGraphDetailed, buildGraphAsync, encodeGraphPayload, pipelineConfig, selectGraphFiles, parseGraphNote, packGraphSiblings, kgRound };\n');
  fs.writeFileSync(path.join(output, 'pipeline-worker.js'),workerSource);
  fs.writeFileSync(path.join(output, 'browser.mjs'), "import { GraphCore, createLayoutStore } from './graph-core.mjs';\n" + i18n + '\n' + adapters + '\nexport { mountGraph, createCanvasPlatform };\n');
  for (const name of ['manifest.json', 'styles.css']) fs.copyFileSync(path.join(root, name), path.join(output, name));
  // Private snapshots belong to explicit test fixtures, never a default build.
  // Clear only the known legacy copy in this generated output directory.
  fs.rmSync(path.join(output, 'smoke-payload.json'), { force: true });
  console.log(JSON.stringify({ bytes: Buffer.byteLength(bundle), sha256: crypto.createHash('sha256').update(bundle).digest('hex'), payloadIncluded: false }));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))build();
