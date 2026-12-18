import {createHash} from 'node:crypto';
export function activeVault(xml,name){
 if(/label="(?:Create new vault|Open folder as vault|Manage vaults)"/.test(xml))return false;
 const tags=[...xml.matchAll(/<XCUIElementTypeStaticText\b[^>]*>/g)].map(m=>Object.fromEntries([...m[0].matchAll(/(\w+)="([^"]*)"/g)].map(a=>[a[1],a[2]])));
 const footers=tags.filter(a=>a.visible==='true'&&Number(a.x)>=40&&Number(a.x)<400&&Number(a.y)>=600&&Number(a.y)<=780&&Number(a.height)>0&&Number(a.height)<=160&&Number(a.y)+Number(a.height)>=750&&Number(a.y)+Number(a.height)<=800&&Number(a.width)>0&&Number(a.width)<400);
 return footers.filter(a=>a.label===name).length===1;
}
export function inventoryDigest(hashes){return createHash('sha256').update(JSON.stringify(Object.entries(hashes).sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex');}
export function newReport(reports,baseline,excluded=[]){return reports.find(r=>!excluded.includes(r.name)&&baseline[r.name]!==r.hash)??null;}
export async function firstGuidance({flow,state,persist,artifact}){
 if(!state.firstGuidanceObserved){if(!await flow.has('Later'))throw Error('First guidance not observed; preserve evidence');await artifact('first-guidance');state.firstGuidanceObserved=true;await persist();}
 await flow.action('later',async()=>!await flow.has('Later'),()=>flow.tap('Later',{area:flow.whole}),{safe:true,message:'请点首次引导Later，不开启同步。'});
}
export async function enableSync(flow){await flow.action('enable-sync',async()=>{const xml=await flow.source();return /<XCUIElementTypeSwitch\b[^>]*label="Layout sync"/.test(xml)||xml.includes('Review range and layout');},async()=>{await flow.inView('Turn on layout sync',{type:'Switch'});await flow.tap('Turn on layout sync',{type:'Switch'});},{message:'请检查Layout sync是否已开启；若未开启，手动开启一次。出现选择/审阅则保留不选。'});}
export const changedPid=(before,after)=>Number.isInteger(before)&&before>0&&Number.isInteger(after)&&after>0&&before!==after;
export const ORIGINAL_INVENTORY_DIGEST='c9473939ad7fce560a4ba58f95ebe2df2873daf65ddb28f9b1ab0b1286cef722';
export function isOriginalBlocker(r){const origin=r?.scope?.joinEvidence?.origin,p=origin?.provenance;return r?.status==='ready'&&r.faulted===false&&r.error===null&&r.recoveryReason===null&&r.scope?.accepted===null&&r.scope.localDraft===false&&origin?.healthy===true&&p?.uncertain===true&&['scopeEdited','layoutEdited','restored'].every(k=>p[k]===false)&&r.outcome?.kind==='held'&&r.outcome.reason==='local-work-review';}
