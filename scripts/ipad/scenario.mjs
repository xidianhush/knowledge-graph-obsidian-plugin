import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash,randomBytes} from 'node:crypto';
import {collectStartupEvidence} from './startup-audit-client.mjs';
import {validateConfig,capabilities,request,probeDevices,matchesDevice,candidateHashes} from './core.mjs';
import {caseVaultName,decodeFixture,verifyJoinReport} from './scenario-core.mjs';
import {isDeepStrictEqual} from 'node:util';
import {replayFixture} from './replay-fixture.mjs';
import {activeVault,inventoryDigest,newReport,firstGuidance,enableSync,changedPid,isOriginalBlocker} from './recovery.mjs';
import {nativeFlow,Assistance} from './native-flow.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),base=path.join(root,'.local/ipad-automation');
const argv=process.argv.slice(2);let state,dir,afc,id,c,flow,lock,deviceLock,deviceLockPath,expectedForAudit;
const sha=b=>createHash('sha256').update(b).digest('hex');
async function json(p){return JSON.parse(await fs.readFile(p,'utf8'));}
async function persist(){await fs.writeFile(path.join(dir,'state.next.json'),JSON.stringify(state,null,2)+'\n');await fs.rename(path.join(dir,'state.next.json'),path.join(dir,'state.json'));}
function localPath(p){const resolved=path.resolve(root,p);if(!resolved.startsWith(path.join(root,'.local')+path.sep))throw Error('Scenario configuration and artifacts must be ignored local files');return resolved;}
async function deviceRoot(){const found=[];for(const prefix of ['/','/Documents/','/Vaults/','/Documents/Vaults/']){const p=prefix+state.vaultName;if(await afc.exists(p)&&await afc.isdir(p))found.push(p);}if(found.length!==1)throw Error('Expected one exact owned vault');return found[0];}
async function artifact(label){try{await flow.exactVault(state.vaultName);const xml=await flow.source();await fs.writeFile(path.join(dir,label+'.xml'),xml);const png=await request(c.server,'GET','/session/'+id+'/screenshot');await fs.writeFile(path.join(dir,label+'.png'),Buffer.from(png,'base64'));}catch{state.artifactGuardStopped=true;await persist();}}
async function phase(name,fn){if(state.phases[name])return;state.currentPhase=name;await persist();await fn();state.phases[name]=true;await persist();}
async function reportInventory(){const vault=await deviceRoot(),list=[];for(const name of (await afc.listdir(vault)).filter(n=>/^Knowledge-Map-Sync-Report-\d+-[0-9a-f]{16}\.json$/.test(n))){const bytes=await afc.getFileContents(vault+'/'+name);list.push({name,hash:sha(bytes),data:JSON.parse(bytes.toString('utf8'))});}return list;}
async function readReport(after){const vault=await deviceRoot(),names=(await afc.listdir(vault)).filter(n=>/^Knowledge-Map-Sync-Report-\d+-[0-9a-f]{16}\.json$/.test(n)).sort();for(const name of names.reverse()){const data=JSON.parse((await afc.getFileContents(vault+'/'+name)).toString('utf8'));if(Date.parse(data.timestamp)>Date.parse(after))return data;}return null;}
async function writeNew(relative,bytes){const vault=await deviceRoot(),target=vault+'/'+relative;if(await afc.exists(target)){if(state.writeIntent[relative]!==sha(bytes))throw Error('Refuse pre-existing case file');if(sha(await afc.getFileContents(target))===sha(bytes))return;await afc.setFileContents(target,bytes);if(sha(await afc.getFileContents(target))!==sha(bytes))throw Error('Owned partial write recovery failed');return;}let parent=vault;for(const part of relative.split('/').slice(0,-1)){parent+='/'+part;if(!await afc.exists(parent))await afc.mkdir(parent);else if(!await afc.isdir(parent))throw Error('Unexpected parent file');}state.writeIntent[relative]=sha(bytes);await persist();await afc.setFileContents(target,bytes);if(sha(await afc.getFileContents(target))!==sha(bytes))throw Error('Device readback differs');}
async function auditEvidence(name,minimumBoot=1,ready=null){
 const vault=await deviceRoot(),folder=vault+'/.obsidian/plugins/knowledge-graph-smoke';
 state.auditRequests??={};state.auditSnapshots??={};
 for(let attempt=0;attempt<3;attempt++){
  const requestId=randomBytes(16).toString('hex');state.auditRequests[requestId]=name;await persist();
  const requestPath=folder+'/startup-audit-request.json';
  if(await afc.exists(requestPath)){const old=JSON.parse((await afc.getFileContents(requestPath)).toString('utf8'));if(old.version!==1||!Object.hasOwn(state.auditRequests,old.id))throw Error('Refuse foreign diagnostic request');}
  const got=await collectStartupEvidence({id:requestId,minimumBoot,read:async kind=>{const p=folder+(kind==='audit'?'/startup-audit-v1.json':'/startup-engine-status-v1.json');if(!await afc.exists(p))return '';return (await afc.getFileContents(p)).toString('utf8');},write:async text=>{await afc.setFileContents(requestPath,Buffer.from(text));if((await afc.getFileContents(requestPath)).toString('utf8')!==text)throw Error('Diagnostic request readback differs');},wait:flow.wait});
  const frozen=await json(state.candidateManifest);if(!isDeepStrictEqual(got.report.build,frozen.build))throw Error('Diagnostic runtime identity differs');
  await fs.writeFile(path.join(dir,name+'-audit.json'),JSON.stringify(got.audit,null,2));
  await fs.writeFile(path.join(dir,name+'-engine.json'),JSON.stringify(got.report,null,2));
  state.auditSnapshots[name]={...got.summary,requestId};await persist();
  if(!ready||ready(got.report))return got.report;
  await flow.wait();
 }
 throw Error('Engine did not reach the expected stable state; evidence preserved');
}
async function exportPhase(name,after){
 if(state.startupAudit){const r=await auditEvidence(name,name==='persistence-report'?state.auditSnapshots['after-pre-sync-restart'].boot+1:state.auditSnapshots['after-pre-sync-restart'].boot,r=>{if(isOriginalBlocker(r))return true;try{verifyJoinReport(r,expectedForAudit,{after:'1970-01-01T00:00:00Z',freshAtLoad:name==='adoption-report'&&state.mode==='Direct'});return true;}catch{return false;}});await fs.writeFile(path.join(dir,name+'.json'),JSON.stringify(r,null,2));return r;}

 state.reportBaselines??={};state.reportEvidence??={};
 if(!state.reportBaselines[name]){state.reportBaselines[name]=Object.fromEntries((await reportInventory()).map(r=>[r.name,r.hash]));await persist();}
 let selected;const observe=async()=>{selected=newReport(await reportInventory(),state.reportBaselines[name],name==='persistence-report'?[state.reportEvidence['adoption-report']?.name].filter(Boolean):[]);return !!selected;};
 if(!await observe()){await flow.ensurePluginSettings(state.vaultName);await flow.exportReport(name,observe);}
 if(!selected)throw Error('New report not available');
 state.reportEvidence[name]={name:selected.name,hash:selected.hash};await persist();
 await fs.writeFile(path.join(dir,name+'.json'),JSON.stringify(selected.data,null,2));return selected.data;
}
try{
 if(argv.length!==2||!['--config','--resume'].includes(argv[0]))throw Error('Usage: test:ipad:scenario -- --config .local/...json OR --resume RUN-ID-MODE');
 if(argv[0]==='--config'){
  const input=await json(localPath(argv[1]));const vaultName=caseVaultName(input.runId,input.mode);dir=path.join(base,'cases',input.runId+'-'+input.mode);
  await fs.mkdir(path.join(base,'cases'),{recursive:true});await fs.mkdir(dir);lock=await fs.open(path.join(dir,'run.lock'),'wx');await lock.writeFile(String(process.pid));
  if(!/^KM Automation(?: (?:Direct|Restart) 1203| Repro [a-zA-Z0-9-]{6,32} (?:Direct|Restart))?$/.test(input.initialVaultName))throw Error('Initial vault must be a known synthetic vault');
  state={schemaVersion:1,runId:input.runId,mode:input.mode,vaultName,initialVaultName:input.initialVaultName,fixtureDir:localPath(input.fixtureDir),startedAt:new Date().toISOString(),status:'running',phases:{},actions:{},writeIntent:{},assistance:[],unattended:true};if(input.startupAudit===true){if(input.mode!=='Restart')throw Error('Startup audit currently calibrates Restart only');state.startupAudit=true;state.candidateDir=localPath(input.candidateDir);state.candidateManifest=localPath(input.candidateManifest);}if(input.startupInterrupt){if(input.mode!=='Restart'||!['pre-returned','ui-returned'].includes(input.startupInterrupt)||input.startupAudit)throw Error('Invalid interrupt-only preparation');state.startupInterrupt=input.startupInterrupt;state.candidateDir=localPath(input.candidateDir);state.candidateManifest=localPath(input.candidateManifest);}await persist();
 }else{
  if(!/^[a-zA-Z0-9-]{6,32}-(Direct|Restart)$/.test(argv[1]))throw Error('Invalid resume id');dir=path.join(base,'cases',argv[1]);lock=await fs.open(path.join(dir,'run.lock'),'wx');await lock.writeFile(String(process.pid));state=await json(path.join(dir,'state.json'));
  if(state.vaultName!==caseVaultName(state.runId,state.mode)||path.basename(dir)!==state.runId+'-'+state.mode)throw Error('Resume identity differs');
  if(state.status==='reproduced-origin-unverified')throw new Assistance('preserve-reproduced','复现现场已保留；禁止恢复操作，须另行诊断。');
  if(state.status==='needs-assistance'){state.assistance.push({step:state.blockedStep,message:state.message,resumedAt:new Date().toISOString()});state.unattended=false;}delete state.blockedStep;delete state.message;
  state.status='running';await persist();
 }
 c=validateConfig(await json(path.join(base,'config.json')));
 deviceLockPath=path.join(base,'device-'+sha(Buffer.from(c.udid)).slice(0,16)+'.lock');deviceLock=await fs.open(deviceLockPath,'wx');await deviceLock.writeFile(String(process.pid));
 const manifest=await json(path.join(state.fixtureDir,'manifest.json')),files=decodeFixture(await json(path.join(state.fixtureDir,'payload.json')),manifest),expected=await json(path.join(state.fixtureDir,'expected.json'));
 if(inventoryDigest(manifest.hashes)!=='c9473939ad7fce560a4ba58f95ebe2df2873daf65ddb28f9b1ab0b1286cef722')throw Error('Not the canonical original 22-operation fixture');
 const replayed=await replayFixture(files);if(!isDeepStrictEqual(expected,replayed))throw Error('Oracle differs from independent replay of canonical bytes');
 expectedForAudit=expected;
 const identity=sha(Buffer.from(JSON.stringify({hashes:manifest.hashes,expected})));if(state.fixtureIdentity&&state.fixtureIdentity!==identity)throw Error('Frozen fixture or oracle changed during resume');state.fixtureIdentity=identity;
 const candidate=state.candidateDir?localPath(state.candidateDir):path.resolve(root,c.candidateDir),candidateBytes=Object.fromEntries(await Promise.all(['main.js','manifest.json','styles.css'].map(async n=>[n,await fs.readFile(path.join(candidate,n))]))),hashes=Object.fromEntries(Object.entries(candidateBytes).map(([n,b])=>[n,sha(b)])),frozen=await json(state.candidateManifest?localPath(state.candidateManifest):path.join(base,'candidate-manifest.json'));if(state.startupAudit&&frozen.build?.startupAudit?.version!==1)throw Error('Not an audit candidate');if(state.startupInterrupt&&(frozen.build?.startupInterrupt?.version!==1||frozen.build.startupInterrupt.target!==state.startupInterrupt))throw Error('Wrong interruption candidate');
 if(JSON.stringify(Object.entries(hashes).sort())!==JSON.stringify(Object.entries(frozen.hashes).sort()))throw Error('Candidate not frozen bytes');
 if(state.candidateHashes&&JSON.stringify(state.candidateHashes)!==JSON.stringify(hashes))throw Error('Candidate changed while resuming');state.candidateHashes=hashes;await persist();
 const mod=await import(pathToFileURL(path.join(base,'toolchain/node_modules/appium-xcuitest-driver/node_modules/appium-ios-remotexpc/build/src/index.js')));
 if(!matchesDevice(await probeDevices(mod),c))throw Error('Target pairing or OS differs');
 const session=await request(c.server,'POST','/session',{capabilities:{alwaysMatch:capabilities(c)}});id=session?.sessionId;if(typeof id!=='string'||!/^[a-zA-Z0-9-]+$/.test(id)){id=null;throw Error('Invalid owned session');}
 const prefix='/session/'+id,api=(method,route,body)=>request(c.server,method,route,body);
 flow=nativeFlow({api,prefix,ledger:state.actions,persist,artifact,guard:async()=>{if(state.phases.prepared){const xml=await flow.source();if(activeVault(xml,state.vaultName)){state.vaultVerifiedAt=Date.now();}else if(!(Date.now()-(state.vaultVerifiedAt??0)<900000&&/(Select a command\.\.\.|Search settings\.\.\.|Sync map layouts|Knowledge graph · Current vault|XCUIElementTypeTextField[^>]*\bx="248"[^>]*\by="126")/.test(xml))){try{await fs.writeFile(path.join(root,'.local/ipad-automation/guard-fail.xml'),xml);}catch{}throw new Assistance('vault','当前库身份不可确认(v3)；请回到本轮合成库并显示左侧库名。');}const marker=(await deviceRoot())+'/.km-automation/KM_AUTOMATION_ONLY.md';if(!await afc.exists(marker)||(await afc.getFileContents(marker)).toString('utf8')!=='# KM_AUTOMATION_ONLY\nOwned isolated reproduction case '+state.runId+'\n')throw Error('Owned vault marker differs');}}});
 const rect=await api('GET',prefix+'/window/rect');if(rect.width!==1194||rect.height!==834)throw new Assistance('viewport','此版本仅校准1194×834横屏，请保持横屏或重新校准后运行。');
 await flow.foreground();
 afc=await(await mod.Services.startHouseArrestService(c.udid,{transport:'usbmux'})).vendDocuments('md.obsidian');
 await phase('created',async()=>{
  if(!state.actions.create?.attempts){await flow.exactVault(state.initialVaultName);let exists=false;for(const p of ['/','/Documents/','/Vaults/','/Documents/Vaults/'])if(await afc.exists(p+state.vaultName))exists=true;if(exists)throw Error('New case name already exists');}
  await flow.action('create',async()=>{try{await deviceRoot();return activeVault(await flow.source(),state.vaultName);}catch{return false;}},async()=>{
   await flow.palette('vault');await flow.tap('Manage vaults',{type:'StaticText',area:flow.whole});await flow.wait();await flow.nativeClickOffscreen('Create new vault');await flow.fill(state.vaultName);
   await flow.touch(1152,778);await flow.wait();await flow.tap('Create a vault',{area:flow.whole});await flow.wait();await flow.touch(32,52);
  },{message:`请仅创建并打开新的设备本地库 ${state.vaultName}；不要覆盖任何已有库。`});
  await flow.exactVault(state.vaultName);
 });
 await flow.exactVault(state.vaultName);state.vaultVerifiedAt=Date.now();
 await phase('prepared',async()=>{
  const vault=await deviceRoot(),plugin=vault+'/.obsidian/plugins/knowledge-graph-smoke';
  if(await afc.exists(plugin+'/data.json'))throw Error('Plugin already started before preparation');
  const enabledFile=vault+'/.obsidian/community-plugins.json',enabled=await afc.exists(enabledFile)?JSON.parse((await afc.getFileContents(enabledFile)).toString('utf8')):[];
  if(!Array.isArray(enabled)||enabled.length)throw Error('Unexpected enabled plugins');
  const entries=await afc.listdir(vault);if(entries.some(n=>!['.obsidian','.trash','.DS_Store','.km-automation',...Object.keys(files).map(n=>n.split('/')[0])].includes(n)))throw Error('Case contains unrelated files');
  async function inspect(relative){if(!await afc.exists(vault+'/'+relative))return;if(await afc.isdir(vault+'/'+relative)){for(const n of await afc.listdir(vault+'/'+relative))await inspect(relative+'/'+n);}else if(!Object.hasOwn(files,relative))throw Error('Unexpected file in fixture subtree');}
  await inspect('Synthetic');await inspect('Knowledge Map Sync');
  for(const [name,bytes]of Object.entries(files))await writeNew(name,bytes);
  await writeNew('.km-automation/KM_AUTOMATION_ONLY.md',Buffer.from('# KM_AUTOMATION_ONLY\nOwned isolated reproduction case '+state.runId+'\n'));
  const runtimeManifest=JSON.parse(candidateBytes['manifest.json'].toString('utf8'));if(runtimeManifest.id!=='knowledge-graph-smoke'||runtimeManifest.isDesktopOnly!==false)throw Error('Wrong runtime');
  for(const name of ['main.js','manifest.json','styles.css'])await writeNew('.obsidian/plugins/knowledge-graph-smoke/'+name,candidateBytes[name]);
  state.installedHashesVerified=true;state.fixtureReadbackVerified=true;state.noDataBeforeFirstEnable=true;
 });
 if(state.startupInterrupt){state.status='prepared';state.message='Prepared only; trigger controller is not armed.';await persist();throw Object.assign(Error('prepared boundary'),{preparedOnly:true});}
 async function pluginEnabled(){const p=(await deviceRoot())+'/.obsidian/community-plugins.json';if(!await afc.exists(p))return false;const list=JSON.parse((await afc.getFileContents(p)).toString('utf8'));if(!Array.isArray(list))throw Error('Unknown enabled list');return list.includes('knowledge-graph-smoke');}
 await phase('plugin-enabled',async()=>{
  if(await pluginEnabled())return;
  await flow.settings(state.vaultName);await flow.tap('Community plugins',{type:'StaticText',area:flow.nav});
  if(await flow.has('Exit Restricted mode'))await flow.action('restricted',async()=>!await flow.has('Exit Restricted mode'),()=>flow.tap('Exit Restricted mode'),{safe:true,message:'请仅在本轮新合成库退出Restricted mode。'});
  await flow.touch(1052,480);await flow.wait();
  const xml=await flow.source(),title=xml.match(/<XCUIElementTypeStaticText\b[^>]*label="Knowledge Map v[^>]*\by="([0-9.-]+)"/);
  if(!title)throw new Assistance('plugin-refresh','请点Installed plugins右侧刷新，确认看到Knowledge Map，暂不要切换其他插件。');
  await flow.action('enable-plugin',pluginEnabled,()=>flow.touch(1034,Number(title[1])+29),{message:'请在本轮新库仅开启Knowledge Map一次。'});
  await flow.tap('Interface',{type:'StaticText',area:flow.nav});
  await flow.action('ribbon',async()=>(await flow.source()).includes('label="Open command palette"'),()=>flow.touch(1030,308),{message:'请在本轮新库Interface中打开Show ribbon。'});
 });
 await phase('first-graph',async()=>{
  await flow.action('open-graph',()=>flow.has('Knowledge graph · Current vault'),async()=>{await flow.closeSettings();await flow.palette('Build knowledge graph');await flow.tap('Build knowledge graph from current vault',{type:'StaticText',area:flow.whole});},{message:'请从命令面板执行Build knowledge graph from current vault一次，不开启同步。'});
  await firstGuidance({flow,state,persist,artifact});if(state.startupAudit)await auditEvidence('first-load');
 });
 async function restart(key){state.restartPid??={};if(!state.restartPid[key]){const pid=(await flow.foreground()).pid;if(!Number.isInteger(pid)||pid<=0)throw Error('Missing old process PID');state.restartPid[key]=pid;await persist();}
  await flow.action(key,async()=>{const a=await flow.foreground();return changedPid(state.restartPid[key],a.pid)&&await flow.has('Knowledge graph · Current vault');},async()=>{await api('POST',prefix+'/execute/sync',{script:'mobile: terminateApp',args:[{bundleId:'md.obsidian'}]});await api('POST',prefix+'/execute/sync',{script:'mobile: activateApp',args:[{bundleId:'md.obsidian'}]});},{message:'请重新打开本轮合成库，脚本不会重复终止/重开。'});
 }
 if(state.mode==='Restart')await phase('restart-before-sync',async()=>{await restart('before-sync');if(state.startupAudit)await auditEvidence('after-pre-sync-restart',state.auditSnapshots['first-load'].boot+1);});
 await phase('sync-enabled',async()=>{
  if(state.startupAudit&&state.manualSyncRequested){
   const observed=await auditEvidence('manual-sync-observation',state.auditSnapshots['after-pre-sync-restart'].boot);
   if(!isOriginalBlocker(observed))verifyJoinReport(observed,expectedForAudit,{after:'1970-01-01T00:00:00Z',freshAtLoad:false});
   state.actions['enable-sync']={status:'passed',kind:'manual-observed',automaticActions:0};await persist();return;
  }
  await flow.ensurePluginSettings(state.vaultName);await enableSync(flow);
 });
 await phase('adoption-report',async()=>{
  state.adoptionAfter??=state.startedAt;await persist();let r=await exportPhase('adoption-report',state.adoptionAfter);
  if(isOriginalBlocker(r)){state.status='reproduced-origin-unverified';state.reproduction={timestamp:r.timestamp,reason:'uncertain origin before initial adoption'};await persist();throw new Assistance('preserve-reproduced','已复现来源不确定，保留审阅现场，不选择或确认方案。');}
  state.adoption=verifyJoinReport(r,expected,{after:'1970-01-01T00:00:00Z',freshAtLoad:state.mode==='Direct'});state.adoptedAt=r.timestamp;
 });
 await phase('restart-after-sync',async()=>{await flow.closeSettings();await restart('after-sync');state.afterRestartAt=new Date().toISOString();});
 await phase('persistence-report',async()=>{const r=await exportPhase('persistence-report',state.afterRestartAt);state.persistence=verifyJoinReport(r,expected,{after:'1970-01-01T00:00:00Z',freshAtLoad:false});});
 state.status='passed';state.finishedAt=new Date().toISOString();await persist();
}catch(error){
 if(error.preparedOnly){}else if(state&&dir){if(state.status!=='reproduced-origin-unverified')state.status=error instanceof Assistance?'needs-assistance':'failed';state.blockedStep=error.step||state.currentPhase;state.message=error.message;await fs.writeFile(path.join(dir,'error.txt'),String(error.stack||error));await persist();}
 else{console.log('Scenario did not start: invalid configuration or existing run; no existing vault was reset.');}
}finally{
 afc?.close();if(id&&c){try{await request(c.server,'DELETE','/session/'+id,undefined,10000);}catch{if(state){state.cleanup='owned session close unconfirmed';await persist();}}}
 if(state){await fs.writeFile(path.join(dir,'REPORT.md'),`# iPad original-history case\n\nStatus: ${state.status}\nMode: ${state.mode}\nStep: ${state.blockedStep||state.currentPhase}\n${state.message||''}\n\nManual assistance count: ${state.assistance.length}\nUnattended: ${state.unattended}\nOriginal failure is not assumed fixed. No cloud or product acceptance inferred.\n`);console.log(JSON.stringify({status:state.status,run:path.basename(dir),step:state.blockedStep,message:state.message,report:path.relative(root,path.join(dir,'REPORT.md'))}));process.exitCode=['passed','prepared'].includes(state.status)?0:state.status==='needs-assistance'||state.status==='reproduced-origin-unverified'?2:1;}
 else process.exitCode=2;
 if(deviceLock){await deviceLock.close();await fs.unlink(deviceLockPath);}
 if(lock){await lock.close();await fs.unlink(path.join(dir,'run.lock'));}
}
