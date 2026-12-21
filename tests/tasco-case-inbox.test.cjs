'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {parse,changes}=require('../tasco-case-inbox.js');
const {record}=require('../server/case-web-push/windows/inbox.cjs');
const {withInbox}=require('../server/case-web-push/windows/inbox-rules.cjs');
const ref='a'.repeat(32),id='1790000000000_'+'b'.repeat(16),id2='1790000000002_'+'c'.repeat(16);
test('validates inbox records, orders newest first and marks only unread records',()=>{
 const base={kind:'received',ref,at:Date.now(),plate:'51K-123.45'};
 const r=parse({[id]:base,[id2]:{...base,read:true},weird:base,['1790000000003_'+'d'.repeat(16)]:{...base,ref:'https://bad/'}});
 assert.deepEqual(r.map(x=>x.id),[id2,id]);
 assert.deepEqual(changes(r),{[id+'/read']:true});
 assert.deepEqual(parse(null),[]);
});
test('Windows stores sanitized display fields once without a raw case ID or push endpoint',async()=>{
 const calls=[],db={raw:async(...args)=>calls.push(args)};
 assert(await record(db,'owner',{kind:'received',plate:'51K12345',garage:'An Phú 0987 654 321',caseId:'PRIVATE'},ref,()=>1790000000000));
 assert.equal(calls.length,1);assert.match(calls[0][0],/^\/caseNoticeInbox\/owner\/items\/1790000000000_[a-f0-9]{16}$/);
 const data=calls[0][1];
 assert.equal(data.method,'PUT');assert.deepEqual(data.body,{kind:'received',plate:'51K-123.45',garage:'Gara An Phú',ref,at:{'.sv':'timestamp'}});
 assert.equal(await record(db,'owner',{kind:'demo'},ref),false);
 assert.equal(await record(db,'owner',{kind:'received'},'../'),false);
 assert.equal(calls.length,1);
});
test('rules keep the prior branches intact and reject broad/global or mismatched rollout',()=>{
 const source={rules:{caseWebPushWindows:{$uid:{config:{'.write':"auth != null && auth.uid === 'sender' && $uid === 'owner'"}}},cases:{'.read':false}}};
 const n=withInbox(source,'sender','owner');const branch=n.rules.caseNoticeInbox.$uid;
 assert.equal(branch['.read'],'auth != null && auth.uid === $uid');
 assert(!branch['.write']);assert.match(branch.items.$id['.write'],/!data.exists/);
 assert.match(branch.items.$id.read['.write'],/auth.uid === \$uid/);
 assert.deepEqual(n.rules.caseWebPushWindows,source.rules.caseWebPushWindows);
 assert.deepEqual(n.rules.cases,source.rules.cases);
 assert.throws(()=>withInbox(n,'sender','owner'));
 assert.throws(()=>withInbox(source,'sender','another'));
});
test('bell is in top-level Home header, and the existing push toggle stays separate',()=>{
 const h=fs.readFileSync(require('node:path').join(__dirname,'../mobile.html'),'utf8');
 const home=h.split('<header id="mainHeader"')[1].split('</header>')[0];
 assert.match(home,/data-case-inbox/);assert.match(home,/data-inbox-badge/);
 assert.match(h.split('<script id="tascoRemote">')[1].split('</script>')[0],/data-rm="case-web-push"/);
});
test('delete-all only sweeps valid keys up to the newest one the user saw, and deletes per item with null',()=>{
 const {sweep,removal}=require('../tasco-case-inbox.js');
 const older='1780000000000_'+'e'.repeat(16),newer='1790000000005_'+'f'.repeat(16);
 assert.deepEqual(sweep([older,id,id2,newer,'bad','../x'],id2),[older,id,id2]);
 assert.deepEqual(sweep([older],'not-an-id'),[]);
 assert.deepEqual(sweep(null,id2),[]);
 assert.deepEqual(removal([id,'bad',id2]),{[id]:null,[id2]:null});
});
test('rules let only the inbox owner delete an existing item; sender stays append-only',()=>{
 const {DELETE_OWN}=require('../server/case-web-push/windows/inbox-rules.cjs');
 const source={rules:{caseWebPushWindows:{$uid:{config:{'.write':"auth != null && auth.uid === 'sender' && $uid === 'owner'"}}}}};
 const w=withInbox(source,'sender','owner').rules.caseNoticeInbox.$uid.items.$id['.write'];
 assert(w.endsWith(' || '+DELETE_OWN));
 assert.match(DELETE_OWN,/auth.uid === \$uid && data.exists\(\) && !newData.exists\(\)/);
 assert.match(w,/^auth != null && auth.uid === 'sender' && \$uid === 'owner' && !data.exists\(\)/);
});
