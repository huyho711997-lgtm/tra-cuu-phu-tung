'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {snapshot,advance,receiver,isPasc}=require('../server/case-web-push/windows/tpax-pasc.cjs');
const notice=require('../tasco-case-notice.js');
const inbox=require('../server/case-web-push/windows/inbox.cjs');
const {withPasc}=require('../server/case-web-push/windows/tpax-pasc-rules.cjs');
const parse=require('../tasco-case-inbox.js').parse;
const {readFileSync}=require('node:fs');
const now=Date.now(),row=(so,pending)=>({so,pending,plate:'47A12345',garage:'GARA MẪU'});
const snap=(rows,at=now,scope='ZONE:365')=>({rows,at,total:rows.length,scope});
const next=(old,rows,n=0,scope='ZONE:365')=>advance(old,snapshot(snap(rows,now+n,scope),now+n),now+n);
test('chỉ trạng thái Chờ duyệt PASC, không HSBT/DNTT/đã duyệt',()=>{
 for(const s of ['Chờ duyệt HSBT','Chờ duyệt DNTT','Đã duyệt PASC','Chờ trình PASC'])assert.equal(isPasc(s),false);
 assert.equal(isPasc('  Chờ duyệt PASC '),true);
});
test('baseline im lặng; trạng thái chuyển, hồ sơ mới, trình lại; không báo lặp hay ngoài zone',()=>{
 let state=next(null,[row('TPAX/A',true),row('TPAX/B',false)]);
 assert.equal(Object.keys(state.pending).length,0);
 state=next(state,[row('TPAX/A',true),row('TPAX/B',true),row('TPAX/C',true)],10);
 assert.deepEqual(Object.values(state.pending).map(p=>p.so).sort(),['TPAX/B','TPAX/C']);
 state.pending={};state=next(state,[row('TPAX/B',true),row('TPAX/C',true)],20);
 state=next(state,[row('TPAX/A',true),row('TPAX/B',true),row('TPAX/C',false)],30);
 assert.equal(Object.keys(state.pending).length,0);
 state=next(state,[row('TPAX/C',true)],40);
 assert.deepEqual(Object.values(state.pending).map(p=>p.so),['TPAX/C']);
 state=next(state,[row('TPAX/D',true)],50,'ALL:365');
 assert.equal(Object.keys(state.pending).length,0);
});
test('từ chối snapshot thiếu, trùng, cũ; không đánh dấu sai',()=>{
 assert.equal(snapshot({...snap([row('TPAX/A',true)]),total:2},now),null);
 assert.equal(snapshot(snap([row('TPAX/A',true),row('TPAX/A',false)]),now),null);
 assert.equal(snapshot(snap([],now-6*60000),now),null);
});
test('receiver ghi mốc trên đĩa, retry nếu lỗi; restart không gửi lại',async()=>{
 let saved=null,clock=now,fail=true,sent=[];
 const store={read:()=>saved,write:v=>{saved=structuredClone(v);}};
 const options={secret:'a'.repeat(64),store,clock:()=>clock,notify:async p=>{if(fail)throw Error('offline');sent.push(p.so);}};
 await receiver(options).check(snap([row('TPAX/A',false)],clock));
 clock+=100;
 await receiver(options).check(snap([row('TPAX/A',true)],clock));
 assert.equal(Object.keys(saved.pending).length,1);
 fail=false;clock+=100;
 await receiver(options).check(snap([row('TPAX/A',true)],clock));
 clock+=100;await receiver(options).check(snap([row('TPAX/A',true)],clock));
 assert.deepEqual(sent,['TPAX/A']);
});
test('preview, route, inbox: không đưa số hồ sơ vào payload, giữ gara và ref',async()=>{
 const ref='b'.repeat(32),group='c'.repeat(24);
 const data=notice.payload('tpax_pasc','47A12345','GARA MẪU',group);
 const rendered=notice.render({...data,noticeRef:ref});
 assert.equal(rendered.title,'Hồ sơ mới chờ duyệt PASC');assert.match(rendered.body,/47A-123\.45.*GARA MẪU/);assert.equal(rendered.pasc,ref);
 assert.equal(notice.render(data),null);
 let record;await inbox.record({raw:async(_,o)=>{record=o.body;}},'u1',data,ref);
 assert.equal(record.garage,'GARA MẪU');assert.equal(record.ref,ref);
 const parsed=parse({[String(now)+'_'+'a'.repeat(16)]:{...record,at:now}});assert.equal(parsed[0].kind,'tpax_pasc');
 assert.match(readFileSync('sw.js','utf8'),/TASCO_OPEN_TPAX_PASC/);
 assert.match(readFileSync('tasco-tpax-claims.js','utf8'),/setTab\('duyet'\)/);
});
test('rules chỉ đổi enum, không mở quyền',()=>{
 const src={rules:{caseNoticeInbox:{$uid:{'.read':'owner',items:{$id:{'.write':'sender',kind:{'.validate':"newData.val() === 'tpax_ai'"}}}}}}};
 const dst=withPasc(src);assert.match(dst.rules.caseNoticeInbox.$uid.items.$id.kind['.validate'],/tpax_pasc/);
 dst.rules.caseNoticeInbox.$uid.items.$id.kind=src.rules.caseNoticeInbox.$uid.items.$id.kind;assert.deepEqual(dst,src);
});
test('loopback HTTP: khóa sai không nhận trạng thái, khóa đúng chỉ baseline',async()=>{
 const {once}=require('node:events');
 let saved=null,notifications=0;
 const r=receiver({secret:'a'.repeat(64),clock:()=>now,store:{read:()=>saved,write:s=>{saved=s;}},notify:async()=>{notifications++;}});
 r.server.listen(0,'127.0.0.1');await once(r.server,'listening');
 try{
  const url='http://127.0.0.1:'+r.server.address().port+'/tpax-pasc/v1';
  const req=k=>fetch(url,{method:'POST',headers:{authorization:'Bearer '+k,'content-type':'application/json'},body:JSON.stringify(snap([row('TPAX/A',true)]))});
  assert.equal((await req('b'.repeat(64))).status,401);assert.equal(saved,null);
  assert.equal((await req('a'.repeat(64))).status,204);assert.equal(notifications,0);
 }finally{await new Promise(resolve=>r.server.close(resolve));}
});
