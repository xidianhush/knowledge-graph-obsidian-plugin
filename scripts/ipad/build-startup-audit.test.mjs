import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {instrumentStartupAudit} from './build-startup-audit.mjs';
const entry=`module.exports=class{async onload(){
 const initialData=await this.loadData(),hadConnection=this.app.loadLocalStorage('c')!=null,hadAuthorization=this.app.loadLocalStorage('a')!=null;
 let host;const scopeSupport={fresh:true};
 host=await createUnifiedSyncHost({app:this.app,saveUnjoined:async()=>{const adapter=this.app.vault.adapter;},scopeSupport});
 this.syncHost=host;
 await super.onload();await host.effective();
 }onunload(){void this.unifiedClose?.();}};`;
const main='const factories={};\nconst loaded=new Map();\nconst PROBE_BUILD={"version":6,"modules":[],"footerSha256":"old"};\n'+entry;
test('overlay binds its actual source identity, adds only its own factory and leaves input immutable',()=>{const got=instrumentStartupAudit(main,'export async function createStartupAudit(){return {};}');new vm.Script(got.main);assert.notEqual(got.build.footerSha256,'old');assert.equal(got.build.startupAudit.version,1);assert(got.main.includes('startupAudit.app'));assert(got.main.includes('startupAudit.adapter'));assert(main.endsWith(entry));assert.equal(main.includes('createStartupAudit'),false);});
test('missing or duplicated hook anchors refuse a guessed overlay',()=>{assert.throws(()=>instrumentStartupAudit(main.replace('this.syncHost=host;',''),'export function createStartupAudit(){}'));assert.throws(()=>instrumentStartupAudit(main.replace('this.syncHost=host;','this.syncHost=host;this.syncHost=host;'),'export function createStartupAudit(){}'));});
