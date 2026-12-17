import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
export function caseVaultName(id,mode){
 if(!/^[a-zA-Z0-9-]{6,32}$/.test(id)||!['Direct','Restart'].includes(mode))throw Error('Invalid isolated case name');
 return `KM Automation Repro ${id} ${mode}`;
}
export function decodeFixture(payload,manifest){
 const names=Object.keys(payload),hashes=manifest?.hashes;
 if(!hashes||!isDeepStrictEqual(names.sort(),Object.keys(hashes).sort()))throw Error('Fixture inventory differs');
 const files={};let ops=0,bootstrap=0,notes=0;
 for(const name of names){
  if(['Synthetic/A.md','Synthetic/B.md','Welcome.md'].includes(name))notes++;
  else if(/^Knowledge Map Sync\/scoped-v1\/[0-9a-f]{32}\/ops\/[0-9a-f.-]+\.json$/.test(name))ops++;
  else if(/^Knowledge Map Sync\/bootstrap-v1\/[0-9a-f]{32}\/[0-9a-f.-]+\.json$/.test(name))bootstrap++;
  else throw Error('Unexpected fixture path');
  const bytes=Buffer.from(payload[name],'base64');
  if(!bytes.length||bytes.length>8*1024*1024||createHash('sha256').update(bytes).digest('hex')!==hashes[name])throw Error('Fixture hash mismatch');
  files[name]=bytes;
 }
 if(ops!==22||bootstrap!==1||notes!==3||manifest.scopedRecords!==22||manifest.sharedFiles!==23||manifest.notes!==3)throw Error('Expected complete original 22-record fixture');
 return files;
}
const decode=s=>s.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>');
export function controlRect(xml,label,{disclosure=false,type='Button',allowInvisible=false,preferRow=false,yOffset=0,area={left:370,top:108,right:1082,bottom:760}}={}){
 if(!['Button','Switch','StaticText','TextField'].includes(type))throw Error('Unknown control type');
 const tags=[...String(xml).matchAll(new RegExp(`<XCUIElementType${type}\\b[^>]*>`,'g'))].map(m=>Object.fromEntries([...m[0].matchAll(/(\w+)="([^"]*)"/g)].map(a=>[a[1],decode(a[2])])));
 const outer=tags.filter(a=>a.label===label+', '+label),items=(outer.length?outer:tags.filter(a=>a.label===label)).filter(a=>(allowInvisible||a.visible!=='false')&&a.enabled!=='false'&&Number(a.x)>=area.left&&Number(a.y)>=area.top&&Number(a.x)+Number(a.width)<=area.right&&Number(a.y)+Number(a.height)<=area.bottom);
 if(items.length>1&&preferRow)items.sort((a,b)=>Number(b.width)-Number(a.width));
 if(items.length>1&&(!preferRow||Number(items[0].width)===Number(items[1].width)))throw Error('Expected one control');
 const {x,y,width,height}=Object.fromEntries(['x','y','width','height'].map(k=>[k,Number(items[0][k])]));
 if(![x,y,width,height].every(Number.isFinite)||width<=0||height<=0||x<area.left||y<area.top||x+width>area.right||y+height>area.bottom)throw Error('Control outside safe viewport');
 return {x:Math.floor(x+(disclosure?Math.min(100,Math.floor(width/2)):width/2)),y:Math.floor(y+height/2+yOffset)};
}
export async function observedAction({key,ledger,persist,observe,act,wait,polls=6,safeRepeat=false}){
 if(await observe()===true){ledger[key]={...ledger[key],status:'passed'};await persist();return {status:'passed'};}
 const state=ledger[key]??={attempts:0,status:'pending'};
 const limit=safeRepeat?2:1;
 while(state.attempts<limit){
  state.attempts++;state.status='issued';await persist();
  try{await act();}catch(error){state.error={name:error.name,cause:String(error.message||'').replace(/[\r\n]/g,' ').slice(0,200)};state.status='needs-assistance';await persist();return {status:'needs-assistance',key};}
  for(let i=0;i<polls;i++){await wait();if(await observe()===true){state.status='passed';await persist();return {status:'passed'};}}
 }
 state.status='needs-assistance';await persist();return {status:'needs-assistance',key};
}
export function verifyJoinReport(r,expected,{after,freshAtLoad,expectedRecords=22}={}){
 if(!Number.isFinite(Date.parse(r?.timestamp))||!Number.isFinite(Date.parse(after))||Date.parse(r.timestamp)<=Date.parse(after))throw Error('Missing or stale runtime report');
 if(!expected||typeof expected.scopeFingerprint!=='string'||!expected.scopeFingerprint||!Number.isSafeInteger(expectedRecords)||expectedRecords<1||expected.records!==expectedRecords||!expected.layoutGroups||typeof expected.layoutGroups!=='object'||!r?.accepted?.snapshot?.groups||!r?.view?.groups)throw Error('Missing required report or oracle shape');
 for(const k of ['pending','pendingSave','layoutDraft','attemptConflict','error','recoveryReason','saveError','selectionPending','rotationPending','externalPending'])if(!Object.hasOwn(r,k))throw Error('Incomplete report');
 if(r.saveError!==null||r.selectionPending!==null||r.rotationPending!==null||r.externalPending!==false)throw Error('Pending external/selection/recovery work');
 if(r.scope?.pending!==null||r.scope?.localDraft!==false||r.view?.busy!==false)throw Error('Missing clear scope/view state');
 if(r.status!=='ready'||r.faulted!==false||r.pending||r.pendingSave||r.layoutDraft||r.attemptConflict||r.error||r.recoveryReason||r.scope?.pending||r.scope?.localDraft||r.view?.busy)throw Error('Runtime has pending or faulted work');
 const evidence=r.scope?.joinEvidence,origin=evidence?.origin,flags=origin?.provenance;
 if(evidence?.freshAtLoad!==freshAtLoad||origin?.fresh!==true||origin?.healthy!==true||!flags||['uncertain','scopeEdited','layoutEdited','restored'].some(k=>flags[k]!==false))throw Error('Origin is not pristine');
 if(r.scope?.accepted?.fingerprint!==expected.scopeFingerprint||r.scope?.accepted?.records!==expected.records)throw Error('Accepted history differs');
 if(!isDeepStrictEqual(r.accepted?.snapshot?.groups,expected.layoutGroups)||!isDeepStrictEqual(r.view?.groups,expected.layoutGroups))throw Error('Accepted or rendered geometry differs');
 return {status:'passed',scopeVerified:true,acceptedAndRenderedLayoutVerified:true};
}
