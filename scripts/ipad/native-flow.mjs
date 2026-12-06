import {activeVault} from './recovery.mjs';
import {controlRect,observedAction} from './scenario-core.mjs';

export class Assistance extends Error {constructor(step,message){super(message);this.name='Assistance';this.step=step;}}
// All screenshots are requested by the caller only after a named-vault guard.
export function nativeFlow({api,prefix,ledger,persist,artifact,guard=async()=>{},wait=()=>new Promise(r=>setTimeout(r,700))}){
 const whole={left:0,top:70,right:1194,bottom:770},nav={left:60,top:120,right:330,bottom:770};
 const source=()=>api('GET',prefix+'/source');
 async function foreground(){const active=await api('POST',prefix+'/execute/sync',{script:'mobile: activeAppInfo',args:[]});if(active?.bundleId!=='md.obsidian')throw new Assistance('foreground','请回到本轮合成库并保持解锁；未操作其他应用。');return active;}
 async function touch(x,y){await foreground();await guard();if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1194||y<0||y>834)throw Error('Unsafe touch');await api('POST',prefix+'/actions',{actions:[{type:'pointer',id:'scenario-finger',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,x,y,origin:'viewport'},{type:'pointerDown',button:0},{type:'pause',duration:160},{type:'pointerUp',button:0}]}]});await api('DELETE',prefix+'/actions');}
 async function stable(label,opts={}){let previous=null;for(let i=0;i<3;i++){let point;try{point=controlRect(await source(),label,opts);}catch{previous=null;await wait();continue;}if(previous&&point.x===previous.x&&point.y===previous.y)return point;previous=point;await wait();}throw new Assistance('locator',`控件尚未稳定或不在安全可见区：${label}`);}
 async function tap(label,opts={}){const point=await stable(label,opts);await touch(point.x,point.y);}
 async function drag(x=850){await foreground();await guard();await api('POST',prefix+'/execute/sync',{script:'mobile: dragFromToForDuration',args:[{duration:0.2,fromX:x,fromY:710,toX:x,toY:240}]});await wait();await source();await wait();}
 async function inView(label,opts={}){for(let i=0;i<3;i++){try{return await stable(label,opts);}catch(error){if(!(error instanceof Assistance))throw error;}await drag();}throw new Assistance('locator',`请将 ${label} 滚入设置可见区；其他值不动。`);}
 async function action(key,observe,act,{safe=false,message=key}={}){await foreground();await guard();const result=await observedAction({key,ledger,persist,observe,act,wait,polls:7,safeRepeat:safe});if(result.status!=='passed'){await artifact(key);throw new Assistance(key,message);}return result;}
 async function has(label){return (await source()).includes('label="'+label.replaceAll('&','&amp;')+'"');}
 async function exactVault(name){await foreground();if(!activeVault(await source(),name))throw new Assistance('vault',`请打开本轮指定库 ${name}，不打开其他库。`);await guard();}
 async function closeSettings(){if((await source()).includes('Search settings...')){await touch(1101,92);await wait();}}
 async function nativeClickOffscreen(label,type='Button'){
  await foreground();await guard();const elements=await api('POST',prefix+'/elements',{using:'-ios predicate string',value:`type == 'XCUIElementType${type}' AND label == '${label}'`});
  if(elements.length!==1)throw new Assistance('locator',`未找到唯一控件：${label}`);
  const elementId=elements[0]['element-6066-11e4-a52e-4f735466cecf'];
  await api('POST',prefix+'/execute/sync',{script:'mobile: scrollToElement',args:[{elementId}]});
  await api('POST',prefix+'/element/'+elementId+'/click',{});await wait();
 }
 async function fill(value){await foreground();await guard();const items=await api('POST',prefix+'/elements',{using:'-ios predicate string',value:"type == 'XCUIElementTypeTextField' AND visible == true"});if(items.length!==1)throw new Assistance('input','需要唯一可见输入框；请保持当前表单。');const element=items[0]['element-6066-11e4-a52e-4f735466cecf'];await api('POST',prefix+'/element/'+element+'/clear',{});await api('POST',prefix+'/element/'+element+'/value',{text:value});await wait();if(!(await source()).includes('value="'+value+'"'))throw new Assistance('input','输入回显不一致，创建前已停止。');}
 async function palette(command){await closeSettings();await touch(43,310);await wait();await fill(command);}
 async function settings(name){await exactVault(name);if((await source()).includes('Search settings...'))return;await touch(376,770);await wait();}
 async function pluginSettings(name){await settings(name);await nativeClickOffscreen('Knowledge Map','StaticText');}
 async function ensurePluginSettings(name){await exactVault(name);const xml=await source();if(xml.includes('Search settings...')&&xml.includes('label="Advanced &amp; recovery'))return;await pluginSettings(name);}
 async function exportReport(key,observe){
  if(await observe())return;
  if(!await has('Export sync status')){
   await action(key+'-advanced',async()=>await has('Diagnostics, Diagnostics')||await has('Export sync status'),async()=>{await inView('Advanced & recovery',{disclosure:true});await tap('Advanced & recovery',{disclosure:true});},{safe:true,message:'请展开 Advanced & recovery，其他开关不动。'});
   await action(key+'-diagnostics',()=>has('Export sync status'),async()=>{await inView('Diagnostics',{disclosure:true});await tap('Diagnostics',{disclosure:true});},{safe:true,message:'请展开 Diagnostics，其他开关不动。'});
  }
  await action(key,observe,async()=>{await inView('Export sync status');await tap('Export sync status');},{safe:true,message:'请在当前合成库点一次 Export sync status；恢复只读回新报告，不重做接入。'});
 }

 return {source,foreground,touch,tap,stable,drag,inView,action,has,exactVault,closeSettings,nativeClickOffscreen,fill,palette,settings,pluginSettings,ensurePluginSettings,exportReport,whole,nav,wait};
}
