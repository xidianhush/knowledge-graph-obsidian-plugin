import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {inventoryDigest,ORIGINAL_INVENTORY_DIGEST} from './recovery.mjs';
import {decodeFixture} from './scenario-core.mjs';
import {replayFixture} from './replay-fixture.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2);
if(args.length!==5||args[0]!=='--source'||args[2]!=='--out'||args[4]!=='--synthetic-confirmed')throw Error('Usage: freeze-fixture.mjs --source SYNTHETIC-VAULT --out .local/NEW-DIR --synthetic-confirmed');
const source=path.resolve(args[1]),out=path.resolve(root,args[3]);
if(!out.startsWith(path.join(root,'.local')+path.sep))throw Error('Output must be a new ignored directory');
const pending=[];
async function visit(relative){const at=path.join(source,relative);if((await fs.lstat(at)).isSymbolicLink())throw Error('Symlinks are not accepted');for(const item of await fs.readdir(at,{withFileTypes:true})){const name=relative+'/'+item.name;if(item.isSymbolicLink())throw Error('Symlink in history');if(item.isDirectory())await visit(name);else if(item.isFile())pending.push(name);else throw Error('Unknown history entry');}}
if((await fs.lstat(source)).isSymbolicLink())throw Error('Source vault is a symlink');
await visit('Knowledge Map Sync');
if((await fs.lstat(path.join(source,'Synthetic'))).isSymbolicLink()||path.dirname(await fs.realpath(path.join(source,'Synthetic')))!==await fs.realpath(source))throw Error('Synthetic parent must be a real local directory');
for(const name of ['Synthetic/A.md','Synthetic/B.md','Welcome.md']){if(!(await fs.lstat(path.join(source,name))).isFile()||(await fs.lstat(path.join(source,name))).isSymbolicLink())throw Error('Expected synthetic note');pending.push(name);}
const payload={},hashes={},original=new Map();
for(const name of pending){const bytes=await fs.readFile(path.join(source,name));original.set(name,bytes);payload[name]=bytes.toString('base64');hashes[name]=createHash('sha256').update(bytes).digest('hex');}
if(!original.get('Synthetic/A.md').toString('utf8').includes('独立测试库中的合成笔记')||!original.get('Synthetic/B.md').toString('utf8').includes('这是一篇合成笔记')||!original.get('Welcome.md').toString('utf8').startsWith('This is your new *vault*.'))throw Error('Original synthetic note markers differ; no arbitrary notes accepted');
const manifest={createdAt:new Date().toISOString(),sharedFiles:23,scopedRecords:22,notes:3,privateConfigCopied:false,hashes};
if(inventoryDigest(hashes)!==ORIGINAL_INVENTORY_DIGEST)throw Error('Source differs from canonical original 22-operation fixture');
manifest.canonicalDigest=ORIGINAL_INVENTORY_DIGEST;
const files=decodeFixture(payload,manifest),expected=await replayFixture(files);
await fs.mkdir(out);
await fs.writeFile(path.join(out,'payload.json'),JSON.stringify(payload,null,2)+'\n');
const reread=decodeFixture(JSON.parse(await fs.readFile(path.join(out,'payload.json'),'utf8')),manifest);
for(const [name,bytes]of original){if(!(await fs.readFile(path.join(source,name))).equals(bytes)||!reread[name].equals(bytes))throw Error('Source or readback changed during freeze');}
manifest.sourceUnchangedDuringFreeze=true;
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
await fs.writeFile(path.join(out,'expected.json'),JSON.stringify(expected,null,2)+'\n');
console.log(JSON.stringify({status:'passed',scopedRecords:22,sharedFiles:23,notes:3,replayStatus:expected.replayStatus,out:path.relative(root,out)}));
