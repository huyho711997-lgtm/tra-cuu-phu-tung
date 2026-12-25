// b241: đẩy ảnh lên TPAX chạy ngầm — hiện ngay, không mất ảnh khi tắt app, không sinh lệnh trùng, chỉ báo khi lỗi
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../tasco-tpax-push.js'),src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),till=async(f,m)=>{for(let i=0;i<600&&!f();i++)await wait(5);assert.ok(f(),m||'quá giờ chờ');};
function world(){   // phần sống qua các lần mở app: kho trong máy + máy chủ
  const W={db:new Map(),jobs:[],files:new Map(),up:0,maxUp:0,ups:0,fail:null,insFail:null,seq:0};
  W.store={all:async()=>[...W.db.values()].map(x=>structuredClone(x)),put:async v=>{W.db.set(v.id,structuredClone(v));},del:async k=>{W.db.delete(k);}};
  W.client={storage:{from:b=>({upload:async(p,blob)=>{assert.equal(b,'tpax-cache');W.up++;W.ups++;W.maxUp=Math.max(W.maxUp,W.up);await wait(2);W.up--;const e=W.fail?.(p);if(e)return {error:e};W.files.set(p,blob.size);return {};}})},
    from:t=>{assert.equal(t,'tpax_jobs');return {insert:async j=>{const e=W.insFail?.(j);if(e&&!e.after)return {error:e};if(W.jobs.some(x=>x.id===j.id))return {error:{code:'23505',message:'dup'}};W.jobs.push({...j,status:'pending',result:'',seq:W.seq++});return {error:e?.after?{message:'Failed to fetch'}:null};},
      select:()=>({eq:(k,v)=>({maybeSingle:async()=>({data:W.jobs.find(x=>x.id===v)||null})}),in:async(k,v)=>({data:W.jobs.filter(x=>v.includes(x.id)).map(x=>({id:x.id,status:x.status,result:x.result}))})})};}};
  W.relay=(st='done',msg='ok',f=()=>true)=>W.jobs.filter(x=>x.status==='pending'&&f(x)).forEach(x=>{x.status=st;x.result=msg;});
  return W;
}
const all=[];test.afterEach(()=>all.splice(0).forEach(q=>q.stop()));   // hàng đợi còn lệnh thì hẹn giờ mãi
function app(W,o={}){const ev=[],q=P.create({client:()=>W.client,store:W.store,every:6,delay:[3,3,3],on:(n,e)=>ev.push([n,e.id]),...o});all.push(q);return {q,ev,n:k=>ev.filter(x=>x[0]===k).length};}
const bufs=n=>Array.from({length:n},(_,i)=>new Uint8Array(20+i).buffer);
const item=(id,n=1,x={})=>({id,so:'TPAX/XCG-01/2026/0001759',label:'Báo giá',kind:'doc_upload',bufs:bufs(n),changes:paths=>({k:'bg',ma:'TPAX/GTTL/19',paths}),...x});

test('đẩy xong thì báo done và xóa khỏi máy; đường dẫn đúng khuôn máy trung gian nhận',async()=>{
  const W=world(),a=app(W);await a.q.start('u');await a.q.add(item('e1',2));await till(()=>W.jobs.length===1);
  const j=W.jobs[0];assert.equal(j.kind,'doc_upload');assert.equal(j.changes.ma,'TPAX/GTTL/19');assert.equal(j.changes.paths.length,2);
  for(const p of j.changes.paths){assert.ok(p.startsWith('up/TPAX_XCG-01_2026_0001759/'));assert.match(p,/^[A-Za-z0-9_\/.-]+$/);assert.ok(W.files.has(p),'ảnh có trong kho trước khi tạo lệnh');}
  await wait(30);assert.equal(a.n('done'),0,'chưa có xác nhận thì không báo xong');assert.equal(a.q.stage(a.q.get('e1')),'queue');
  W.jobs[0].status='running';await till(()=>a.q.stage(a.q.get('e1'))==='relay');W.jobs[0].status='done';await till(()=>a.n('done')===1);assert.equal(W.db.size,0);assert.equal(a.n('error'),0);
});
test('nhiều ảnh chia lô 6, vào hàng đợi đúng thứ tự, không chờ lô trước xong',async()=>{
  const W=world(),a=app(W);await a.q.start('u');void a.q.add(item('e1',14));void a.q.add(item('e2',1));await till(()=>W.jobs.length===4);
  assert.deepEqual(W.jobs.map(j=>j.changes.paths.length),[6,6,2,1]);assert.ok(W.maxUp<=3);W.relay();await till(()=>a.n('done')===2);
});
test('tạo hạng mục mới: lô đầu xong mới gửi lô sau; tạo lỗi thì không gửi tiếp',async()=>{
  const ch=(paths,sent)=>({create:!sent,...(sent?{append:true}:{}),paths});
  let W=world(),a=app(W);await a.q.start('u');await a.q.add(item('n',8,{kind:'tt_photo',changes:ch}));await till(()=>W.jobs.length===1);await wait(40);assert.equal(W.jobs.length,1);assert.equal(W.jobs[0].changes.create,true);
  W.relay();await till(()=>W.jobs.length===2);assert.deepEqual([W.jobs[1].changes.create,W.jobs[1].changes.append],[false,true]);W.relay();await till(()=>a.n('done')===1);
  W=world();a=app(W);await a.q.start('u');await a.q.add(item('n',8,{kind:'tt_photo',changes:ch}));await till(()=>W.jobs.length===1);W.relay('error','TPAX từ chối');await till(()=>a.n('error')===1);assert.equal(W.jobs.length,1);assert.equal(a.q.get('n').msg,'TPAX từ chối');assert.equal(a.q.get('n').left,8);
});
test('tắt app giữa chừng: mở lại chạy tiếp, đúng tài khoản, không sinh lệnh thứ hai',async()=>{
  const W=world(),a=app(W);await a.q.start('u');W.insFail=()=>({after:true});   // lệnh đã vào máy chủ nhưng app mất mạng trước khi biết
  await a.q.add(item('e1',3));await till(()=>W.jobs.length===1);a.q.stop();W.insFail=null;assert.equal(W.db.size,1);
  const x=app(W);await x.q.start('khác');await wait(30);assert.equal(x.q.list().length,0);assert.equal(W.jobs.length,1);
  const b=app(W);await b.q.start('u');await till(()=>b.q.stage(b.q.get('e1'))==='queue');await wait(30);assert.equal(W.jobs.length,1);W.relay();await till(()=>b.n('done')===1);assert.equal(W.db.size,0);
});
test('mất mạng lúc gửi thì tự gửi lại; không có quyền thì báo ngay',async()=>{
  let W=world(),a=app(W),n=0;W.fail=()=>n++<2?{message:'Failed to fetch'}:null;await a.q.start('u');await a.q.add(item('e1',1));await till(()=>W.jobs.length===1);assert.equal(a.n('error'),0);
  W=world();a=app(W);W.fail=()=>({message:'new row violates row-level security policy'});await a.q.start('u');await a.q.add(item('e1',1));await till(()=>a.n('error')===1);assert.match(a.q.get('e1').msg,/quản trị/);assert.equal(W.jobs.length,0);assert.equal(a.q.get('e1').sure,true);
});
test('máy trung gian báo lỗi: không tự gửi lại; bấm đẩy lại chỉ gửi đúng lô lỗi bằng lệnh mới, kể cả sau khi mở lại app',async()=>{
  const W=world(),a=app(W);await a.q.start('u');await a.q.add(item('e1',8));await till(()=>W.jobs.length===2);
  W.jobs[0].status='done';W.relay('error','Không rõ kết quả');await till(()=>a.n('error')===1);await wait(40);assert.equal(W.jobs.length,2);assert.equal(a.q.get('e1').left,2);a.q.stop();
  const b=app(W);await b.q.start('u');assert.equal(b.n('error'),1,'mở lại app vẫn báo lỗi còn treo');b.q.retry('e1');await till(()=>W.jobs.length===3);assert.equal(W.jobs[2].changes.paths.length,2);assert.notEqual(W.jobs[2].id,W.jobs[1].id);W.relay();await till(()=>b.n('done')===1);
});
test('bỏ ảnh lỗi thì xóa khỏi máy; máy trung gian tắt lâu chỉ nhắc một lần và vẫn giữ hàng đợi',async()=>{
  const W=world();let t=1e6;const a=app(W,{now:()=>t});await a.q.start('u');await a.q.add(item('e1'));await till(()=>W.jobs.length===1);t+=6*60e3;await till(()=>a.n('slow')===1);await wait(40);assert.equal(a.n('slow'),1);assert.equal(a.n('error'),0);
  W.relay('error','x');await till(()=>a.n('error')===1);await a.q.drop('e1');assert.equal(W.db.size,0);assert.equal(a.q.list().length,0);
});
test('màn hình: chọn giấy tờ xong không mở bảng chờ, ảnh xe và hạng mục chỉ còn một bước xác nhận; lỗi mập mờ nhắc kiểm tra TPAX',()=>{
  const f=src.slice(src.indexOf('  function tpUploadBox('),src.indexOf('  const pqUrls='));assert.match(f,/o\.ask\?pqAsk\(so,p,o\):pqAdd\(so,p,o\)/);
  const add=src.slice(src.indexOf('  function pqAdd('),src.indexOf('  const pqUrls='));assert.doesNotMatch(add,/pqBox|tpLoadBegin|phWait/);
  const m=new Function(src.slice(src.indexOf('  function pqMsg('),src.indexOf('  function pqBanner('))+'return pqMsg;')();
  assert.match(m({msg:'TPAX trả lỗi 500',n:1,left:1}),/Kiểm tra ảnh trên TPAX trước khi đẩy lại/);assert.doesNotMatch(m({msg:'Chưa gửi được ảnh.',n:1,left:1,sure:true}),/Kiểm tra ảnh/);
  assert.match(m({msg:'Mã mục giấy tờ không hợp lệ.'}),/1\.35\.119/);assert.match(m({msg:'Hạng mục "A" đã có ảnh trên TPAX.',neu:true}),/tải lại hồ sơ/);assert.match(m({msg:'x',n:8,left:2}),/Đã xong 6\/8 ảnh/);
});
