/* b382: xem lại thư đã gửi và ghép phản hồi (mail_inbox) */
const test=require('node:test'),assert=require('node:assert/strict'),M=require('../tasco-tpax-mail.js');
const sent={id:'s1',status:'done',result:'{"v":"mail1"}',created_at:'2026-12-27T13:27:20Z',changes:{to:'huyho71@gmail.com; b@c.vn',subject:'Test luồng mail',body:'test'}};
const msg=o=>({id:'m'+Math.random(),from:'Huy <huyho71@gmail.com>',subject:'RE: Test luồng mail',date:'2026-12-27T14:00:00Z',...o});

test('bỏ tiền tố trả lời/chuyển tiếp khi so tiêu đề',()=>{
  for(const s of ['RE: Test','Re:  re: test','TL: Test','Trả lời: Test','FW: Test','Fwd:Test','AW: Test','RE[2]: Test'])assert.equal(M.normSubject(s),'test',s);
  assert.equal(M.normSubject('Báo cáo RE: xe'),'báo cáo re: xe');
});
test('ghép phản hồi theo tiêu đề + người gửi + giờ',()=>{
  assert.equal(M.repliesFor(sent,[msg()]).length,1);
  assert.equal(M.repliesFor(sent,[msg({from:'la@x.vn'})]).length,0,'người lạ cùng tiêu đề không tính');
  assert.equal(M.repliesFor(sent,[msg({date:'2026-12-26T10:00:00Z'})]).length,0,'thư đến trước khi gửi không tính');
  assert.equal(M.repliesFor(sent,[msg({subject:'Khác'})]).length,0);
  assert.equal(M.repliesFor(sent,[msg({from:'huy.hq@tpax.vn'})]).length,0,'thư của chính mình không tính');
});
test('ưu tiên sent_job và Message-ID',()=>{
  assert.equal(M.repliesFor(sent,[msg({subject:'bất kỳ',from:'z@z.vn',sent_job:'s1'})]).length,1);
  assert.equal(M.repliesFor(sent,[msg({sent_job:'s9'})]).length,0,'đã ghép vào thư khác thì không ghép lại');
  const s2={...sent,result:'{"v":"mail2","message_id":"<abc@tpax>"}'};
  assert.equal(M.repliesFor(s2,[msg({subject:'x',from:'z@z.vn',in_reply_to:'<abc@tpax>'})]).length,1);
  assert.equal(M.repliesFor(s2,[msg({subject:'x',from:'z@z.vn',references:'<o@t> <abc@tpax>'})]).length,1);
});
test('phản hồi xếp theo giờ, bỏ trùng giữa các lần đọc',()=>{
  const a=msg({id:'a',date:'2026-12-27T15:00:00Z'}),b=msg({id:'b',date:'2026-12-27T14:00:00Z'});
  const jobs=[{status:'done',result:JSON.stringify({v:'inbox1',messages:[a,b]})},{status:'done',result:JSON.stringify({v:'inbox1',messages:[a]})},{status:'error',result:'x'}];
  const all=M.inboxMessages(jobs);assert.equal(all.length,2);
  assert.deepEqual(M.repliesFor(sent,all).map(m=>m.id),['b','a']);
  assert.equal(M.replyCount([sent,{...sent,id:'s2',status:'error'}],all).get('s1'),2);
});
test('trạng thái đọc hộp thư đến',()=>{
  const now=Date.parse('2026-12-28T04:00:00Z'),ago=s=>new Date(now-s*1000).toISOString();
  assert.equal(M.inboxState([],now).state,'none');
  assert.equal(M.inboxState([{status:'pending',created_at:ago(30)}],now).state,'checking');
  assert.equal(M.inboxState([{status:'pending',created_at:ago(400)}],now).state,'stale');
  assert.equal(M.inboxState([{status:'error',result:'Chưa đăng nhập hộp thư',created_at:ago(5)}],now).why,'Chưa đăng nhập hộp thư');
  const d=M.inboxState([{status:'done',result:'{"checked_at":"2026-12-28T03:59:00Z"}',created_at:ago(90)}],now);assert.equal(d.state,'done');assert.equal(d.at,'2026-12-28T03:59:00Z');
});
test('dòng thư đã gửi bấm được, có số phản hồi',()=>{
  const h=M.historyHtml([sent],new Map([['s1',2]]));
  assert.match(h,/data-mail-view="s1" role="button" tabindex="0"/);assert.match(h,/2 phản hồi/);
  assert.doesNotMatch(M.historyHtml([sent]),/phản hồi</);
});
test('không gửi lệnh đọc khi extension chưa đủ bản, và không gửi trùng',async()=>{
  const ins=[];let need=null;
  const rows=[];
  const client={from:()=>{const b={select:()=>b,eq:()=>b,order:()=>b,limit:()=>b,then:r=>r({data:rows.slice(),error:null}),
    insert:row=>{ins.push(row);const d={id:'i'+ins.length,status:'pending',created_at:new Date().toISOString()};rows.unshift(d);return {select:()=>({single:async()=>({data:d,error:null})})};}};return b;}};
  const st=M.inboxStore(client,async v=>{need=v;throw Error('Cần extension 1.35.'+v+' trở lên.');});
  await assert.rejects(st.check([sent]),/1\.35\.159/);assert.equal(need,159);assert.equal(ins.length,0);st.stop();
  const ok=M.inboxStore(client,async()=>{});
  await Promise.all([ok.check([sent]),ok.check([sent])]);assert.equal(ins.length,1,'hai lần bấm cùng lúc chỉ một lệnh');
  assert.equal(ins[0].kind,'mail_inbox');assert.equal(ins[0].changes.sent[0].job,'s1');assert.ok(ins[0].changes.since<sent.created_at);
  await ok.check([sent],true);assert.equal(ins.length,1,'đang chờ máy trung gian thì không gửi thêm');ok.stop();
});
test('migration có loại lệnh mail_inbox',()=>{
  const fs=require('fs'),sql=fs.readFileSync(__dirname+'/../supabase/migrations/20261228040000_tpax_jobs_kind_mail_inbox.sql','utf8');
  assert.match(sql,/'mail_send'/);assert.match(sql,/'mail_inbox'/);assert.match(sql,/'net_speed'/);
});
