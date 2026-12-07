import {isDeepStrictEqual} from 'node:util';
export async function captureStopWitness({ledger,target,appState,dataExists,persist}){if(typeof ledger.postStopDataPresent==='boolean'||ledger.postStopWitnessLost)return;if(await appState()!==1){ledger.rapid=false;ledger.postStopWitnessLost=true;await persist();return;}ledger.postStopDataPresent=await dataExists();if(typeof ledger.postStopDataPresent!=='boolean')throw Error('Invalid post-stop witness');ledger.rapid=ledger.observedWithinBudget===true&&(target!=='pre-returned'||ledger.postStopDataPresent===false);await persist();}
export function validateReopenedBinding(d,{identity,oldBoot,expectedBoot,expectedPid,currentPid,id,build}){if(!Number.isInteger(expectedPid)||expectedPid<=0||currentPid!==expectedPid||d?.version!==1||d.id!==id||d.probe?.runToken!==identity.runToken||d.probe.target!==identity.target||typeof d.probe.bootToken!=='string'||!/^[a-f0-9]{16}$/.test(d.probe.bootToken)||d.probe.bootToken===oldBoot||d.probe.priorBootToken!==oldBoot||(expectedBoot&&d.probe.bootToken!==expectedBoot)||d.probe.error!==null||d.probe.dropped!==0||!isDeepStrictEqual(d.report?.build,build))throw Error('Reopened response/PID/boot binding differs');}
export function assertOwnedInterruptRequest(d,owned){if(!d||Object.keys(d).sort().join(',')!=='id,version'||d.version!==1||typeof d.id!=='string'||!/^[a-f0-9]{32}$/.test(d.id)||!Object.hasOwn(owned,d.id))throw Error('Foreign diagnostic request');}
export function validateInterruptBeacon(d,identity){
 if(d?.version!==1||d.runToken!==identity.runToken||d.target!==identity.target||typeof d.bootToken!=='string'||!/^[a-f0-9]{16}$/.test(d.bootToken)||!Number.isFinite(d.signalAt)||d.dropped!==0||!Array.isArray(d.events)||!d.events.length||d.events.length>128||!Number.isInteger(d.eventSeq))throw Error('Wrong or incomplete interrupt beacon');
 for(const[i,e]of d.events.entries())if(e.seq!==i+1||!Number.isFinite(e.time))throw Error('Invalid beacon sequence');
 const initial=d.events.find(e=>e.name==='initial-evidence'),event=d.events.find(e=>e.seq===d.eventSeq);
 if(!initial||initial.fresh!==true||initial.hadData!==false||initial.hadConnection!==false||initial.hadAuthorization!==false)throw Error('Not a clean first startup');
 if(identity.target==='pre-returned'){if(event?.name!=='local-write-returned'||event.key!=='pre'||d.events.some(e=>e.name==='data-write-returned'&&e.ui))throw Error('Source target window already progressed');}
 else if(event?.name!=='data-write-returned'||event.ui!==true||event.onboarding!=='shown')throw Error('Not the initial UI write');
 return d;
}
export async function interruptOnce({ledger,persist,verify,terminate,appState,now,seenAt}){
 if(ledger.confirmed)return;
 if(ledger.issued){if(await appState()!==1)throw Error('Prior terminate is unconfirmed; never automatically repeat');ledger.confirmed=true;ledger.rapid=false;ledger.observedToConfirmedMs=null;await persist();return;}
 await verify();ledger.issued=true;await persist();
 const ack=await terminate();if(await appState()!==1)throw Error('Termination not confirmed; preserve the one issued intent');
 ledger.confirmed=true;ledger.acknowledged=ack===true;ledger.observedToConfirmedMs=now()-seenAt;ledger.observedWithinBudget=ledger.acknowledged&&ledger.observedToConfirmedMs>=0&&ledger.observedToConfirmedMs<=3000;ledger.rapid=false;await persist();
}
