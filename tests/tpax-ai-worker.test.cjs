'use strict';
/* b103: máy trung gian đọc ảnh hồ sơ TPAX chạy nền (thoát app vẫn chạy) rồi gửi thông báo đẩy. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../server/case-web-push/windows/tpax-ai-worker.cjs');
const notice=require('../tasco-case-notice.js');
const inbox=require('../server/case-web-push/windows/inbox.cjs');
const {withTpaxAi}=require('../server/case-web-push/windows/tpax-ai-rules.cjs');
const {withInbox}=require('../server/case-web-push/windows/inbox-rules.cjs');

const JOB='1790000000000_0123456789abcdef';
const tok=exp=>'x.'+Buffer.from(JSON.stringify({exp})).toString('base64url')+'.y';
const now=()=>1790000000000+5000;
function rawJob(o={}){
  return {so:'TPAX/XCG-01/2026/0006469',plate:'47A41545',at:1790000000000,model:'gemini-4-hydrogen-xhigh',token:tok(1790000000+3600),dk:true,
    files:{0:{id:'DRIVE_GPLX_0001',name:'gplx.jpg'},1:{id:'DRIVE_DK_00002',name:'dk.jpg'},2:{id:'DRIVE_BACK_0003',name:'back.jpg'},3:{id:'DRIVE_BAD_00004',name:'mo.jpg'}},
    prompts:{ocr:'OCR',cls:'CLS',dk:'DK'},...o};
}
function fakeDb(extra={}){
  const writes=[];
  return {writes,async raw(path,o={}){writes.push([path,o.method||'GET',o.body]);if(path.endsWith('/ctl/cancel'))return extra.cancel===true;return null;}};
}
function fakeFetch({fail401=false,bad=new Set(['DRIVE_BAD_00004'])}={}){
  const calls={ocr:0,cls:0,dk:0},saved=[];
  const json=(o,s=200)=>({ok:s<300,status:s,json:async()=>o,headers:{get:()=>'image/jpeg'},body:{cancel:async()=>{}},arrayBuffer:async()=>new ArrayBuffer(0)});
  async function f(url,o){
    if(url.endsWith('/functions/v1/tasco-drive')){
      const b=JSON.parse(o.body);assert.equal(o.headers.Authorization.startsWith('Bearer x.'),true);
      if(fail401)return json({},401);
      return {ok:true,status:200,headers:{get:()=>'image/jpeg'},arrayBuffer:async()=>Buffer.from('img-'+b.fileId)};
    }
    if(url.includes('/rest/v1/tpax_ai_seen')){saved.push(JSON.parse(o.body));return json({},201);}
    if(url==='http://127.0.0.1:18317/v1/chat/completions'){
      const b=JSON.parse(o.body),sys=b.messages[0].content,img=b.messages[1].content[1].image_url.url;
      assert.equal(b.model,'gemini-4-hydrogen-xhigh');assert.equal(o.headers.Authorization,'Bearer KEY');
      const id=Buffer.from(img.split(',')[1],'base64').toString().replace('img-','');
      if(sys==='OCR'){calls.ocr++;
        if(bad.has(id))return json({},500);
        if(id==='DRIVE_GPLX_0001')return json({choices:[{message:{content:'{"type":"license","license":{"number":"790123456789","class":"B2","validFrom":"01/02/2020","validTo":"01/02/2030"}}'}}]});
        if(id==='DRIVE_DK_00002')return json({choices:[{message:{content:'{"type":"inspection","inspection":{"number":"KD-123456","plate":"47A-415.45","validFrom":"","validTo":""}}'}}]});
        return json({choices:[{message:{content:'{"type":"other"}'}}]});
      }
      if(sys==='CLS'){calls.cls++;if(bad.has(id))return json({},500);return json({choices:[{message:{content:'{"kind":"license","side":"back"}'}}]});}
      if(sys==='DK'){calls.dk++;return json({choices:[{message:{content:'{"type":"inspection","inspection":{"validFrom":"10/01/2026","validTo":"09/07/2027"}}'}}]});}
    }
    throw Error('unexpected '+url);
  }
  return {f,calls,saved};
}
const shrinkImpl=async(buf,mime)=>({buf,mime});

test('lượt đọc hợp lệ mới được nhận; số hồ sơ, mô hình, mã ảnh lạ bị loại',()=>{
  assert.ok(W.parseJob(JOB,rawJob()));
  assert.equal(W.parseJob('x',rawJob()),null);
  assert.equal(W.parseJob(JOB,rawJob({so:'https://evil'})),null);
  assert.equal(W.parseJob(JOB,rawJob({model:'a b'})),null);
  assert.equal(W.parseJob(JOB,rawJob({prompts:{ocr:'',cls:'C'}})),null);
  const j=W.parseJob(JOB,rawJob({files:{0:{id:'../etc',name:'x'},1:{id:'GOOD_ID_123',name:'y'}}}));
  assert.deepEqual(j.files.map(f=>f.id),['GOOD_ID_123']);
  assert.equal(W.pending(j,now()),true);
  assert.equal(W.pending({...j,state:{st:'run',at:now(),items:{0:{st:'read'}}}},now()),false);
  assert.equal(W.pending({...j,state:{st:'run',at:now()}},now()),true,'b107: mới có dấu đã nhận, chưa đọc thì vẫn chờ chạy');
  assert.equal(W.pending({...j,state:{st:'run',at:now()-11*60000,items:{0:{st:'read'}}}},now()),true,'bộ gửi khởi động lại giữa lượt thì chạy lại');
  assert.equal(W.pending({...j,state:{st:'done',at:0}},now()),false);
});

test('máy trung gian đọc đủ các bước như app, lưu kết quả cho app, ảnh lỗi thử lại 1 lần, xong thì báo',async()=>{
  const db=fakeDb(),F=fakeFetch();let notified=null;
  const st=await W.runJob({db,base:'/caseWebPushWindows/OWNER',job:W.parseJob(JOB,rawJob()),key:'KEY',fetchImpl:F.f,shrinkImpl,clock:now,par:2,notify:async(j,s)=>{notified=[j.id,{...s}];}});
  assert.equal(st.st,'done');assert.equal(st.read,3);assert.equal(st.fail,1);assert.equal(st.total,4);
  assert.equal(F.calls.dk,1,'đăng kiểm thiếu ngày thì hỏi riêng 2 ngày một lần');
  const dk=F.saved.find(x=>x.drive_file_id==='DRIVE_DK_00002').result;
  assert.equal(dk.fields.dkTu,'10/01/2026');assert.equal(dk.fields.dkDen,'09/07/2027');assert.equal(dk.dkTried,true);
  const back=F.saved.find(x=>x.drive_file_id==='DRIVE_BACK_0003').result;
  assert.equal(back.type,'cls');assert.equal(back.kind,'license');assert.equal(back.side,'back');
  assert.equal(F.saved.every(x=>x.so_hs==='TPAX/XCG-01/2026/0006469'&&x.processed===false&&x.model==='gemini-4-hydrogen-xhigh'),true);
  assert.equal(F.calls.ocr,5,'ảnh lỗi được thử lại đúng 1 lần (4 ảnh + 1 lần thử lại)');
  const last=db.writes.filter(w=>w[0].endsWith('/state')).at(-1)[2];
  assert.equal(last.st,'done');assert.equal(last.items[3].st,'err');
  assert.ok(db.writes.some(w=>w[0].endsWith('/'+JOB+'/token')&&w[1]==='DELETE'),'xong thì xoá phiên đăng nhập app gửi kèm');
  assert.equal(notified[0],JOB);assert.equal(notified[1].read,3);
});

test('phiên đăng nhập hết hạn, thiếu khoá, Drive từ chối: dừng sớm, báo lỗi rõ, không đọc tiếp',async()=>{
  const db=fakeDb(),F=fakeFetch();
  let st=await W.runJob({db,base:'/b',job:W.parseJob(JOB,rawJob({token:tok(1790000000-10)})),key:'KEY',fetchImpl:F.f,shrinkImpl,clock:now});
  assert.equal(st.st,'error');assert.match(st.msg,/quá hạn/);assert.equal(F.calls.ocr,0);
  st=await W.runJob({db,base:'/b',job:W.parseJob(JOB,rawJob()),key:'',fetchImpl:F.f,shrinkImpl,clock:now});
  assert.equal(st.st,'error');assert.match(st.msg,/CLIProxyAPI/);
  const F2=fakeFetch({fail401:true});
  st=await W.runJob({db,base:'/b',job:W.parseJob(JOB,rawJob()),key:'KEY',fetchImpl:F2.f,shrinkImpl,clock:now,par:1});
  assert.equal(st.st,'error');assert.match(st.msg,/Phiên đăng nhập app đã hết hạn/);assert.equal(F2.calls.ocr,0);
});

test('app huỷ lượt (không còn gì cần đọc): máy trung gian dừng, không gửi thông báo',async()=>{
  const db=fakeDb({cancel:true}),F=fakeFetch();let sent=0;
  const st=await W.runJob({db,base:'/b',job:W.parseJob(JOB,rawJob()),key:'KEY',fetchImpl:F.f,shrinkImpl,clock:now,notify:async()=>{sent++;}});
  assert.equal(st.st,'cancel');assert.equal(sent,0);assert.equal(F.calls.ocr,0);
});

test('vòng nhận lượt: chỉ chạy lượt đang chờ, lỗi quyền chỉ báo một lần',async()=>{
  const logs=[],F=fakeFetch();let n=0;
  const db={writes:[],async raw(path,o={}){if(path==='/b/tpaxAi')return {[JOB]:rawJob(),'1790000000001_aaaaaaaaaaaaaaaa':{...rawJob(),state:{st:'done',at:1}}};if(path.endsWith('/ctl/cancel'))return null;return null;}};
  const w=W.watcher({db,base:'/b',log:s=>logs.push(s),notify:async()=>{n++;},keyLoader:async()=>'KEY',fetchImpl:F.f,shrinkImpl,clock:now});
  await w.tick();assert.equal(n,1);
  const bad={async raw(){throw Error('Yêu cầu Firebase không thành công (HTTP 401).');}};
  const w2=W.watcher({db:bad,base:'/b',log:s=>logs.push(s),keyLoader:async()=>'KEY'});
  await w2.tick();await w2.tick();
  assert.equal(logs.filter(s=>/tpaxAi/.test(s)).length,1);
});

test('thông báo đẩy: có biển số và số ảnh, không mang số hồ sơ; bấm vào mở đúng lượt',()=>{
  const p=notice.payload('tpax_ai','47A41545',JOB,{read:5,total:6,fail:1});
  assert.deepEqual(p,{kind:'tpax_ai',job:JOB,plate:'47A-415.45',read:5,total:6,fail:1});
  const r=notice.render({...p,so:'TPAX/XCG-01/2026/0006469',caseId:'PRIVATE'});
  assert.equal(r.title,'AI đọc xong, còn 1 ảnh lỗi');assert.equal(r.ai,JOB);assert.equal(r.tag,'tasco-tpax-ai-'+JOB);
  assert.equal(JSON.stringify(r).includes('0006469'),false);
  assert.equal(notice.render({kind:'tpax_ai',job:'../x'}),null);
  assert.match(notice.render({kind:'tpax_ai',job:JOB,err:true}).title,/chưa đọc được/);
});

test('chuông lưu số hồ sơ để mở đúng hồ sơ; luật Firebase sinh đúng phạm vi',async()=>{
  const writes=[],db={async raw(p,o){writes.push([p,o.body]);}};
  assert.equal(await inbox.record(db,'u1',{...notice.payload('tpax_ai','47A41545',JOB,{read:1,total:1}),so:'TPAX/XCG-01/2026/0006469'},'a'.repeat(32)),true);
  assert.equal(writes[0][1].kind,'tpax_ai');assert.equal(writes[0][1].garage,'TPAX/XCG-01/2026/0006469');assert.equal(writes[0][1].plate,'47A-415.45');
  assert.equal(await inbox.record(db,'u1',{...notice.payload('tpax_ai','47A41545',JOB,{}),so:'bad so!'},'a'.repeat(32)),false);
  const scope="auth != null && auth.uid === 'sender' && $uid === 'owner'";
  const base={rules:{caseWebPushWindows:{$uid:{config:{'.write':scope}}},caseNoticeInbox:{$uid:{items:{$id:{kind:{'.validate':"newData.val() === 'ocr'"}}}}}}};
  const out=withTpaxAi(base,'sender','owner').rules;
  const t=out.caseWebPushWindows.$uid.tpaxAi;
  assert.equal(t['.read'],scope);assert.equal(t.$job.state['.write'],scope);assert.equal(t.$job.token['.write'],scope+' && !newData.exists()');
  assert.equal(t.$job.$other['.validate'],false);
  assert.match(out.caseNoticeInbox.$uid.items.$id.kind['.validate'],/'tpax_ai'/);
  assert.throws(()=>withTpaxAi({rules:{}},'sender','owner'));
  assert.equal(JSON.stringify(withTpaxAi(out?{rules:out}:{}, 'sender','owner')).split("'tpax_ai'").length-1,1,'chạy lại không thêm trùng');
});

/* b106: lượt báo — app đã tự đọc, máy trung gian chỉ gửi thông báo + dòng trong chuông, không gọi AI, không cần phiên đăng nhập */
test('lượt báo: không đọc ảnh, ghi trạng thái xong rồi gửi thông báo đúng số ảnh',async()=>{
  const raw=rawJob({model:'tasco-notice',token:undefined,dk:undefined,prompts:{ocr:'notice',cls:'read=4;total=5;fail=1;err=0'}});
  const j=W.parseJob(JOB,raw);
  assert.deepEqual({...j.notice},{read:4,total:5,fail:1,err:false});
  assert.equal(W.parseJob(JOB,{...raw,prompts:{ocr:'notice',cls:'read=9;total=5;fail=1;err=0'}}),null,'số ảnh vô lý thì bỏ');
  assert.equal(W.parseJob(JOB,{...raw,prompts:{ocr:'notice',cls:'xyz'}}),null);
  const logs=[];let sent=null,fetched=0;
  const db={writes:[],async raw(path,o={}){this.writes.push([path,o.method||'GET',o.body]);if(path==='/b/tpaxAi')return {[JOB]:raw};return null;}};
  const w=W.watcher({db,base:'/b',log:s=>logs.push(s),notify:async(job,st)=>{sent={job,st};},keyLoader:async()=>'KEY',fetchImpl:async()=>{fetched++;throw Error('không được gọi');},clock:now});
  await w.tick();
  assert.equal(fetched,0,'không tải ảnh, không gọi AI');
  assert.equal(sent.st.read,4);assert.equal(sent.st.total,5);assert.equal(sent.st.fail,1);assert.equal(sent.st.st,'done');
  const put=db.writes.find(x=>x[0]==='/b/tpaxAi/'+JOB+'/state');
  assert.equal(put[1],'PUT');assert.equal(put[2].st,'done');
  const data=notice.payload('tpax_ai',sent.job.plate,sent.job.id,{read:sent.st.read,total:sent.st.total,fail:sent.st.fail,err:sent.st.st==='error'});
  assert.equal(notice.render(data).title,'AI đọc xong, còn 1 ảnh lỗi');
});

test('lượt báo quá 15 phút (bộ gửi vừa bật lại): đánh dấu xong, không bắn thông báo cũ',async()=>{
  const raw=rawJob({model:'tasco-notice',token:undefined,prompts:{ocr:'notice',cls:'read=0;total=2;fail=2;err=1'}});
  const job=W.parseJob(JOB,raw);let n=0;const writes=[];
  const st=await W.noticeJob({db:{async raw(p,o){writes.push([p,o.body]);}},base:'/b',job,notify:async()=>{n++;},clock:()=>job.at+16*60000});
  assert.equal(n,0);assert.equal(st.st,'error');assert.equal(writes.length,1);
});

/* b107: thấy lượt là ghi dấu "đã nhận" ngay, kể cả khi đang đọc lượt khác */
test('vòng nhận lượt ghi dấu đã nhận ngay cho mọi lượt mới, rồi mới đọc lần lượt',async()=>{
  const J2='1790000000002_bbbbbbbbbbbbbbbb',F=fakeFetch();const order=[];
  const tree={[JOB]:rawJob(),[J2]:rawJob()};
  const db={async raw(path,o={}){
    if(path==='/b/tpaxAi')return JSON.parse(JSON.stringify(tree));
    if(path.endsWith('/ctl/cancel'))return null;
    const m=/^\/b\/tpaxAi\/([^/]+)\/state$/.exec(path);
    if(m&&o.method==='PUT'){order.push([m[1],o.body.items?'items':'ack']);tree[m[1]].state=o.body;}
    return null;}};
  const w=W.watcher({db,base:'/b',notify:async()=>{},keyLoader:async()=>'KEY',fetchImpl:F.f,shrinkImpl,clock:now});
  await w.tick();
  assert.deepEqual(order.slice(0,2),[[JOB,'ack'],[J2,'ack']],'cả hai lượt được đánh dấu đã nhận trước khi đọc');
  assert.equal(tree[JOB].state.st,'done');assert.equal(tree[J2].state.st,'done');
  assert.equal(W.acked({st:'run'}),true);assert.equal(W.acked({st:'run',items:{0:{}}}),false);
});

/* b128: lượt đẩy — app giao lệnh tpax_jobs rồi thoát; máy trung gian theo dõi và báo khi xong */
const U1='11111111-2222-4333-8444-555555555555',U2='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const rawPush=(o={})=>({so:'TPAX/XCG-01/2026/0006469',plate:'48A30764',at:1790000000000,model:'tasco-push',token:tok(1790000000+3600),
  files:{0:{id:U1,name:'Ốp cản trước'},1:{id:U2,name:'Cản sau phải'}},prompts:{ocr:'push',cls:''},...o});
test('b128: lượt đẩy hợp lệ được nhận; bộ đọc AI (parseJob) bỏ qua để bộ gửi bản cũ không đọc nhầm',()=>{
  const p=W.parsePush(JOB,rawPush());
  assert.equal(p.push,true);assert.deepEqual(p.files.map(f=>f.id),[U1,U2]);
  assert.equal(W.parseJob(JOB,rawPush()),null,'prompts.cls trống: bộ đọc AI bỏ qua');
  assert.equal(W.parsePush(JOB,rawPush({files:{0:{id:'DRIVE_GPLX_0001',name:'x'}}})),null,'chỉ nhận mã lệnh dạng uuid');
  assert.equal(W.parsePush(JOB,rawJob()),null,'lượt đọc AI không phải lượt đẩy');
});
test('b128: theo dõi lệnh tới khi xong rồi gửi một thông báo đúng số mục',async()=>{
  const db=fakeDb(),sent=[];let n=0;
  const f=async(url,o)=>{
    assert.ok(url.includes('/rest/v1/tpax_jobs?select=id,status&id=in.('+U1+','+U2+')'));assert.ok(o.headers.Authorization.startsWith('Bearer x.'));
    n++;const st=n===1?['running','pending']:n===2?['done','running']:['done','error'];
    return {ok:true,status:200,json:async()=>[{id:U1,status:st[0]},{id:U2,status:st[1]}]};
  };
  const st=await W.pushJob({db,base:'/caseWebPushWindows/u',job:W.parsePush(JOB,rawPush()),notify:async(j,x)=>sent.push(x),fetchImpl:f,clock:now,sleep:async()=>{}});
  assert.equal(st.st,'done');assert.equal(st.read,1);assert.equal(st.fail,1);
  assert.deepEqual(sent,[{ok:1,total:2,fail:1,late:false}]);
  assert.ok(db.writes.some(([p,m])=>p.endsWith('/token')&&m==='DELETE'),'xoá phiên đăng nhập khi xong');
  const nt=notice.render(notice.payload('tpax_push','48A30764',JOB,sent[0]));
  assert.equal(nt.title,'Đã đẩy lên TPAX, còn 1 mục lỗi');assert.match(nt.body,/48A-307\.64 · Đã đẩy 1\/2 mục, 1 mục lỗi/);assert.equal(nt.push,JOB);
  assert.equal(notice.render(notice.payload('tpax_push','48A30764',JOB,{ok:2,total:2,fail:0})).title,'Đã đẩy xong lên TPAX');
});
test('b128: phiên đăng nhập hết hạn hoặc quá lâu: báo chưa đẩy xong, không theo dõi mãi',async()=>{
  const sent=[];
  const st=await W.pushJob({db:fakeDb(),base:'/b',job:W.parsePush(JOB,rawPush()),notify:async(j,x)=>sent.push(x),fetchImpl:async()=>({ok:false,status:401}),clock:now,sleep:async()=>{}});
  assert.equal(st.st,'error');assert.equal(sent[0].late,true);
  assert.match(notice.render(notice.payload('tpax_push','48A30764',JOB,sent[0])).title,/chưa đẩy xong/);
});
