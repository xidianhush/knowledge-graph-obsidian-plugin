import assert from 'node:assert/strict';
let api=null;try{api=await import('../src/sync/dialog-dismiss.mjs');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
assert.ok(api,'dialog dismissal controller must exist');
let closed=0,cancelled=0;const d=api.createDialogDismiss({close:()=>closed++,onCancel:()=>cancelled++});
d.beginCommit();d.markCommitted();d.requestClose();d.requestClose();assert.equal(closed,0);d.endCommit();d.requestClose();assert.equal(closed,1);assert.equal(cancelled,0);
const c=api.createDialogDismiss({close:()=>closed++,onCancel:()=>cancelled++});c.requestClose();c.requestClose();assert.equal(cancelled,1);assert.equal(closed,2);
const n=await import('../src/sync/notice-dedup.mjs');let raw=null;const local=n.createNoticeDedup({readLocal:()=>raw,writeLocal:v=>raw=v});
const problem=i=>({vault:'a'.repeat(32),kind:'conflict',revision:String(i)});
assert.equal(local.shouldAutoOpen(problem(1)),true);local.dismiss(problem(1));assert.equal(local.shouldAutoOpen(problem(1)),false);assert.equal(local.shouldAutoOpen(problem(2)),true);
for(let i=2;i<70;i++)local.dismiss(problem(i));assert.equal(local.shouldAutoOpen(problem(1)),false,'eviction cannot cause old modal to reopen');
const reopened=n.createNoticeDedup({readLocal:()=>raw,writeLocal:v=>raw=v});assert.equal(reopened.shouldAutoOpen(problem(1)),false);
console.log('Dismissal defers during commit, closes/cancels once, and bounded local dedup survives reopening.');
