export function validateAuditTrace(d,{minimumBoot=1}={}){
 if(d?.version!==1||d.tool!=='knowledge-map-startup-audit'||!Number.isInteger(d.boot)||d.boot<minimumBoot||d.truncated!==false||d.dropped!==0||!Array.isArray(d.events)||!d.events.length||d.events.length>384)throw Error('Missing, truncated or wrong-boot audit');
 for(const [i,e]of d.events.entries())if(e.seq!==i+1||!Number.isInteger(e.boot)||e.boot<1||e.boot>d.boot||!Number.isFinite(e.time)||typeof e.name!=='string')throw Error('Audit sequence invalid');
 const initial=d.events.find(e=>e.boot===1&&e.name==='initial-evidence');
 if(!initial||initial.hadData!==false||initial.fresh!==true||initial.hadConnection!==false||initial.hadAuthorization!==false)throw Error('First-load evidence was not captured from a new case');
 for(let b=1;b<=d.boot;b++)if(!d.events.some(e=>e.name==='boot'&&e.boot===b))throw Error('Missing boot segment');
 return {boot:d.boot,events:d.events.length,readbackMismatches:d.events.filter(e=>/-readback$/.test(e.name)&&e.matches===false).length,readbackUnavailable:d.events.filter(e=>/-readback$/.test(e.name)&&e.matches===null).length};
}
export async function collectStartupEvidence({id,read,write,wait,polls=20,minimumBoot=1}){
 if(typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid read-only request ID');
 await write(JSON.stringify({version:1,id}));
 for(let i=0;i<polls;i++){
  let result;try{const raw=await read('response');if(typeof raw==='string'&&raw.length<=524288)result=JSON.parse(raw);}catch{}
  if(result?.version===1&&result.id===id){if(!result.report||result.audit?.ok!==true||result.audit?.truncated!==false)throw Error('Engine response has failed audit');const raw=await read('audit');if(typeof raw!=='string'||raw.length>131072)throw Error('Audit exceeds bound');const audit=JSON.parse(raw),summary=validateAuditTrace(audit,{minimumBoot});return {report:result.report,audit,summary};}
  await wait();
 }
 throw Error('No matching read-only engine response');
}
