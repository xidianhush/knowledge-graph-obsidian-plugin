import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateConfig, capabilities, request, probeDevices, matchesDevice } from './core.mjs';
import { installFreshRuntime } from './install.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const local = path.join(root, '.local/ipad-automation');
const run = path.join(local, 'runs', new Date().toISOString().replace(/[:.]/g, '-') + '-install-' + process.pid);
await fs.mkdir(run, { recursive: true });
const report = { command: 'install-fresh-runtime', startedAt: new Date().toISOString(), status: 'failed', installedHashesVerified: false, productScenariosVerified: false };
let id, afc, c;
try {
  c = validateConfig(JSON.parse(await fs.readFile(path.join(local, 'config.json'), 'utf8')));
  if (!['KM Automation', 'KM Automation Fresh'].includes(c.vaultName) || c.vaultMarker !== 'KM_AUTOMATION_ONLY') throw Error('Only a dedicated control vault is implemented');
  const manifest = JSON.parse(await fs.readFile(path.join(local, 'candidate-manifest.json'), 'utf8'));
  const files = {};
  for (const name of ['main.js','manifest.json','styles.css']) files[name] = await fs.readFile(path.resolve(root, c.candidateDir, name));
  const preparation = JSON.parse(await fs.readFile(path.join(local, 'synthetic-vault-preparation.json'), 'utf8'));
  if (preparation.targetVault !== c.vaultName || preparation.readbackVerified !== true) throw Error('No confirmed synthetic preparation');
  const mod = await import(pathToFileURL(path.join(local,'toolchain/node_modules/appium-xcuitest-driver/node_modules/appium-ios-remotexpc/build/src/index.js')));
  if (!matchesDevice(await probeDevices(mod), c)) throw Error('Configured device does not match');
  const session = await request(c.server, 'POST', '/session', { capabilities: { alwaysMatch: capabilities(c) } });
  id = session?.sessionId;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9-]+$/.test(id)) { id = null; throw Error('Invalid owned session'); }
  const prefix = '/session/' + id;
  const active = await request(c.server,'POST',prefix+'/execute/sync',{script:'mobile: activeAppInfo',args:[]});
  if(active?.bundleId !== 'md.obsidian') throw Error('Expected foreground Obsidian');
  const markers = await request(c.server,'POST',prefix+'/elements',{using:'-ios predicate string',value:"label == 'KM_AUTOMATION_ONLY' OR name == 'KM_AUTOMATION_ONLY'"});
  let visible = false;
  for(const item of markers || []) { const element=item['element-6066-11e4-a52e-4f735466cecf']; if(element && await request(c.server,'GET',prefix+'/element/'+encodeURIComponent(element)+'/displayed') === true) visible=true; }
  if(!visible) throw Error('Visible synthetic marker required');
  const service = await mod.Services.startHouseArrestService(c.udid,{transport:'usbmux'});
  afc = await service.vendDocuments('md.obsidian');
  const roots=[];
  for(const p of ['/'+c.vaultName,'/Documents/'+c.vaultName,'/Vaults/'+c.vaultName,'/Documents/Vaults/'+c.vaultName]) if(await afc.exists(p) && await afc.isdir(p)) roots.push(p);
  if(roots.length !== 1) throw Error('Expected one exact synthetic vault path');
  await request(c.server,'POST',prefix+'/execute/sync',{script:'mobile: terminateApp',args:[{bundleId:'md.obsidian'}]});
  Object.assign(report, await installFreshRuntime(afc,{vaultRoot:roots[0],syntheticVaultConfirmed:true,markerSha256:preparation.sha256,files,expectedHashes:manifest.hashes}));
  report.status='passed';
  // Plugin remains disabled; no community-plugin or sync authorization is written.
  await request(c.server,'POST',prefix+'/execute/sync',{script:'mobile: activateApp',args:[{bundleId:'md.obsidian'}]});
} catch(error) {
  report.status='failed'; report.reason='Installation stopped; preserve the dedicated vault and inspect the local error';
  await fs.writeFile(path.join(run,'error.txt'),String(error.stack || error));
} finally {
  afc?.close();
  if(id) {try {await request(c.server,'DELETE','/session/'+id);} catch {report.cleanup='failed';report.status='failed';}}
  report.finishedAt=new Date().toISOString();
  await fs.writeFile(path.join(run,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(`iPad install: ${report.status}; report: ${path.relative(root,path.join(run,'report.json'))}`);
  process.exitCode=report.status==='passed'?0:1;
}
