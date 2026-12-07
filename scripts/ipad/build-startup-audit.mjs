import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function instrumentStartupAudit(main,moduleSource){
 const anchor='const PROBE_BUILD=',at=main.indexOf(anchor),end=main.indexOf(';\n',at);if(at<0||end<0||main.indexOf(anchor,at+anchor.length)>=0)throw Error('Unique build identity required');
 const original=JSON.parse(main.slice(at+anchor.length,end));let entry=main.slice(end+2);
 function once(old,next){if(entry.split(old).length!==2)throw Error('Unique audit hook required: '+old);entry=entry.replace(old,next);}
 once('async onload(){',"async onload(){\n  const startupAudit=await loadProbeModule('startup-audit').createStartupAudit({app:this.app,adapter:this.app.vault.adapter});this.startupAudit=startupAudit;startupAudit.wrapPlugin(this);");
 entry=entry.replaceAll('this.app.loadLocalStorage(', 'startupAudit.app.loadLocalStorage(');
 once('host=await createUnifiedSyncHost({app:this.app,',"startupAudit.record('initial-evidence',{fresh:scopeSupport.fresh,hadData:initialData!=null,hadConnection,hadAuthorization});\n  host=await createUnifiedSyncHost({app:startupAudit.app,");
 once('adapter=this.app.vault.adapter;', 'adapter=startupAudit.adapter(this.app.vault.adapter);');
 once('this.syncHost=host;', 'this.syncHost=host;startupAudit.serve(host,{build:PROBE_BUILD,obsidian:apiVersion,mobile:Platform.isMobile});');
 once('await super.onload();await host.effective();',"await super.onload();await host.effective();startupAudit.record('load-ready');await startupAudit.flush();");
 once('onunload(){void this.unifiedClose?.()', 'onunload(){void this.startupAudit?.close();void this.unifiedClose?.()');
 const build={...original,footerSha256:sha(entry),modules:[...original.modules,{file:'scripts/ipad/startup-audit.mjs',sha256:sha(moduleSource)}],startupAudit:{version:1,baseMainSha256:sha(main),baseFooterSha256:original.footerSha256,moduleSha256:sha(moduleSource)}};
 const prefix=main.slice(0,at),factory="'startup-audit':()=>{\n"+moduleSource.replace(/^export /gm,'')+'\nreturn {createStartupAudit};},\n';
 if(prefix.split('const factories={').length!==2)throw Error('Unique factory root required');
 const result=prefix.replace('const factories={','const factories={'+factory)+'const PROBE_BUILD='+JSON.stringify(build)+';\n'+entry;
 new vm.Script(result);return {main:result,build,entry};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../../',import.meta.url)),args=process.argv.slice(2);if(args.length!==4||args[0]!=='--base'||args[2]!=='--out')throw Error('Usage: --base .local/FROZEN --out .local/NEW');
 const local=p=>{const q=path.resolve(root,p);if(!q.startsWith(path.join(root,'.local')+path.sep))throw Error('Only ignored candidate paths');return q;},base=local(args[1]),out=local(args[3]);
 const files=Object.fromEntries(await Promise.all(['main.js','manifest.json','styles.css'].map(async n=>[n,await fs.readFile(path.join(base,n))])));
 const trusted={'main.js':'1d4082db8b59d39c123c79c7ac83fdd349589b23e94ceb0a7525a56b80c35a23','manifest.json':'93cb01da941b287b06b77c3a6b10a007fe161b4b1a969d45d9879e5a8347c5dd','styles.css':'e75647c5f7877ab7d6bfede3036578c3e54e76beb15a5f1ba9253026e67a19de'};
 for(const [n,b]of Object.entries(files))if(sha(b)!==trusted[n])throw Error('Not frozen diagnostic base: '+n);
 const overlay=instrumentStartupAudit(files['main.js'].toString('utf8'),await fs.readFile(new URL('./startup-audit.mjs',import.meta.url),'utf8'));
 await fs.mkdir(out);const hashes={};for(const [n,b]of Object.entries({...files,'main.js':Buffer.from(overlay.main)})){await fs.writeFile(path.join(out,n),b,{flag:'wx'});hashes[n]=sha(await fs.readFile(path.join(out,n)));if(hashes[n]!==sha(b))throw Error('Candidate readback mismatch');}
 for(const [n,b]of Object.entries(files))if(!(await fs.readFile(path.join(base,n))).equals(b))throw Error('Base changed during build');
 await fs.writeFile(out+'.manifest.json',JSON.stringify({hashes,baseHashes:trusted,build:overlay.build},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({status:'passed',hashes,out:path.relative(root,out)}));
}
