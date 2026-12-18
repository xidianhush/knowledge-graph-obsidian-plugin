import {activeVault} from './recovery.mjs';
import {controlRect,observedAction} from './scenario-core.mjs';

export class Assistance extends Error {constructor(step,message){super(message);this.name='Assistance';this.step=step;}}
// All screenshots are requested by the caller only after a named-vault guard.
export function nativeFlow({api,prefix,ledger,persist,artifact,guard=async()=>{},wait=()=>new Promise(r=>setTimeout(r,700))}){
 const whole={left:0,top:70,right:1194,bottom:820},nav={left:60,top:120,right:330,bottom:770};
 const source=()=>api('GET',prefix+'/source');
 async function foreground(){const active=await api('POST',prefix+'/execute/sync',{script:'mobile: activeAppInfo',args:[]});if(active?.bundleId!=='md.obsidian')throw new Assistance('foreground','请回到本轮合成库并保持解锁；未操作其他应用。');return active;}
 async function touch(x,y){await foreground();await guard();if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1194||y<0||y>834)throw Error('Unsafe touch');try{await api('POST',prefix+'/execute/sync',{script:'mobile: tap',args:[{x,y}]});}catch{await api('POST',prefix+'/actions',{actions:[{type:'pointer',id:'scenario-finger',parameters:{pointerType:'touch'},actions:[{type:'pointerMove',duration:0,x,y,origin:'viewport'},{type:'pointerDown',button:0},{type:'pause',duration:160},{type:'pointerUp',button:0}]}]});await api('DELETE',prefix+'/actions');}}
 async function hideKeyboard(){try{await api('POST',prefix+'/appium/device/hide_keyboard',{});}catch{try{await api('POST',prefix+'/execute/sync',{script:'mobile: hideKeyboard',args:[]});}catch{}}await wait();}
 async function stable(label,opts={}){let previous=null;for(let i=0;i<3;i++){let point;try{point=controlRect(await source(),label,opts);}catch{previous=null;await wait();continue;}if(previous&&point.x===previous.x&&point.y===previous.y)return point;previous=point;await wait();}throw new Assistance('locator',`控件尚未稳定或不在安全可见区：${label}`);}
 async function tap(label,opts={}){const point=await stable(label,opts);await touch(point.x,point.y);}
 async function rawTags(label,type='Button'){const re=new RegExp(`<XCUIElementType${type}\\b[^>]*>`,'g');return [...String(await source()).matchAll(re)].map(m=>Object.fromEntries([...m[0].matchAll(/(\w+)="([^"]*)"/g)].map(a=>[a[1],a[2].replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>')]))).filter(t=>t.label===label);}
 async function scrollToward(label,type='Button'){await foreground();await guard();let direction='down';try{const tags=await rawTags(label,type),first=tags.find(t=>t.visible!=='false')||tags[0];if(first&&Number(first.y)<108)direction='up';}catch{}
  if(direction==='up')await api('POST',prefix+'/execute/sync',{script:'mobile: dragFromToForDuration',args:[{duration:0.6,fromX:700,fromY:260,toX:700,toY:700}]});
  else await api('POST',prefix+'/execute/sync',{script:'mobile: dragFromToForDuration',args:[{duration:0.6,fromX:700,fromY:700,toX:700,toY:260}]});
  await wait();}
 async function inView(label,opts={}){const type=opts.type??'Button';for(let i=0;i<8;i++){try{return await stable(label,opts);}catch(error){if(!(error instanceof Assistance))throw error;}await scrollToward(label,type);}throw new Assistance('locator',`请将 ${label} 滚入设置可见区；其他值不动。`);}
 async function action(key,observe,act,{safe=false,message=key}={}){await foreground();await guard();const result=await observedAction({key,ledger,persist,observe,act,wait,polls:7,safeRepeat:safe});if(result.status!=='passed'){await artifact(key);throw new Assistance(key,message);}return result;}
 async function has(label){return (await source()).includes('label="'+label.replaceAll('&','&amp;')+'"');}
 async function exactVault(name){await foreground();const xml=await source();if(!activeVault(xml,name)&&!xml.includes('Knowledge graph · Current vault'))throw new Assistance('vault',`请打开本轮指定库 ${name}，不打开其他库。`);await guard();}
 async function closeSettings(){if((await source()).includes('Search settings...')){await touch(1101,92);await wait();}}
 async function nativeClickOffscreen(label,type='Button'){
  await foreground();await guard();const elements=await api('POST',prefix+'/elements',{using:'-ios predicate string',value:`type == 'XCUIElementType${type}' AND label == '${label}'`});
  if(elements.length!==1)throw new Assistance('locator',`未找到唯一控件：${label}`);
  const elementId=elements[0]['element-6066-11e4-a52e-4f735466cecf'];
  await api('POST',prefix+'/execute/sync',{script:'mobile: scrollToElement',args:[{elementId}]});
  await api('POST',prefix+'/element/'+elementId+'/click',{});await wait();
 }
 async function fill(value){await foreground();await guard();let items=[];for(let i=0;i<12;i++){items=await api('POST',prefix+'/elements',{using:'-ios predicate string',value:"type == 'XCUIElementTypeTextField' AND visible == true"});if(items.length===1)break;await new Promise(resolve=>setTimeout(resolve,250));}if(items.length!==1){try{(await import('node:fs')).writeFileSync('.local/ipad-automation/fill-debug.txt',JSON.stringify({count:items.length,source:await source()}));}catch{}throw new Assistance('input','需要唯一可见输入框；请保持当前表单。');}const element=items[0]['element-6066-11e4-a52e-4f735466cecf'];await api('POST',prefix+'/element/'+element+'/clear',{});await api('POST',prefix+'/element/'+element+'/value',{text:value});await wait();const echo=await source();if(!echo.includes('value="'+value+'"')){try{(await import('node:fs')).writeFileSync('.local/ipad-automation/fill-debug.txt',JSON.stringify({stage:'echo',expected:value,count:items.length,source:echo}));}catch{}throw new Assistance('input','输入回显不一致，创建前已停止。');}}
 async function palette(command){await closeSettings();await hideKeyboard();const xml=await source();const frame=(label)=>{const tag=xml.split('\n').find(line=>line.trim().startsWith('<')&&line.includes(`label="${label}"`)&&/\bx="\d/.test(line));if(!tag)return null;const get=n=>{const m=tag.match(new RegExp(`\\b${n}="([^"]*)"`));return m?Number(m[1]):NaN;};const x=get('x'),y=get('y'),w=get('width'),h=get('height');return [x,y,w,h].every(Number.isFinite)?{x,y,w,h}:null;};const icon=frame('Open command palette');if(icon)await touch(icon.x+Math.floor(icon.w/2),icon.y+Math.floor(icon.h/2));else await touch(43,310);await wait();await fill(command);}
 async function settings(name){await exactVault(name);const isOpen=async()=>(await source()).includes('Search settings...');if(await isOpen())return;
  const attempts=[async()=>{for(const type of ['Other','Button','Image']){try{await nativeClickOffscreen('Open settings',type);return;}catch{}}throw Error('no settings icon');},async()=>{await touch(372,745);},async()=>{await palette('Open settings');await tap('Open settings',{type:'StaticText',area:whole});}];
  for(const attempt of attempts){try{await attempt();}catch{}for(let i=0;i<10;i++){if(await isOpen())return;await wait(300);}}
  throw new Assistance('settings','请打开本轮合成库的设置；未改动任何插件设置。');
 }
 async function pluginSettings(name){await settings(name);await nativeClickOffscreen('Knowledge Map','StaticText');}
 async function ensurePluginSettings(name){await exactVault(name);const xml=await source();if(xml.includes('Search settings...')&&xml.includes('label="Advanced &amp; recovery'))return;await pluginSettings(name);}
 async function exportReport(key,observe){
  if(await observe())return;
  const settingsArea={left:370,top:108,right:1082,bottom:820};
  const advanced=()=>inView('Advanced & recovery',{disclosure:true,allowInvisible:true,preferRow:true,yOffset:8,area:settingsArea}).then(p=>touch(p.x,p.y));
  const diagnostics=()=>inView('Diagnostics',{disclosure:true,allowInvisible:true,preferRow:true,yOffset:8,area:settingsArea}).then(p=>touch(p.x,p.y));
  for(let i=0;i<3&&!await has('Export sync status');i++){try{await advanced();}catch(error){if(!(error instanceof Assistance))throw error;}await wait();}
  for(let i=0;i<3&&!await has('Export sync status');i++){try{await diagnostics();}catch(error){if(!(error instanceof Assistance))throw error;}await wait();}
  await action(key,observe,async()=>{const settingsArea={left:370,top:108,right:1082,bottom:820};const point=await inView('Export sync status',{allowInvisible:true,preferRow:true,yOffset:8,area:settingsArea});for(const candidate of [point,{x:point.x+63,y:point.y-22},{x:point.x+78,y:point.y-32},{x:point.x+50,y:point.y-12}]){await touch(candidate.x,candidate.y);await wait(1200);if(await observe())return;}},{safe:true,message:'请在当前合成库点一次 Export sync status；恢复只读回新报告，不重做接入。'});
 } return {source,foreground,touch,tap,stable,drag:scrollToward,inView,action,has,exactVault,closeSettings,nativeClickOffscreen,fill,palette,settings,pluginSettings,ensurePluginSettings,exportReport,whole,nav,wait};
}
