const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const L=require('../tasco-tpax-log.js'),js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
test('đọc được các kiểu giờ TPAX, không đoán khi không hiểu',()=>{
  for(const s of ['25/12/2026 00:15','00:15 25/12/2026','2026-12-25T00:15:00'])assert.deepEqual([L.when(s).day,L.when(s).hm],['2026-12-25','00:15']);
  assert.equal(L.when('20261225').hm,'');assert.equal(L.when('25/12/2026 1:05 PM').hm,'13:05');assert.deepEqual([L.when('hôm qua').day,L.when('hôm qua').raw],['','hôm qua']);
});
test('lịch sử mới nhất trước dù TPAX trả chiều nào; lọc không dấu; gộp dòng trùng',()=>{
  const a=[{t:'25/12/2026 08:00',n:'Đỗ An',x:'Sửa giá',a:'UPDATE'},{t:'24/12/2026 09:00',n:'B',x:'hai',a:'ADD'},{t:'24/12/2026 09:00',n:'B',x:'một',a:'ADD'}];
  assert.deepEqual(L.events(a).map(e=>e.x),['Sửa giá','hai','một']);assert.deepEqual(L.events(a.slice().reverse()).map(e=>e.x),['Sửa giá','hai','một']);
  assert.equal(L.events(a,{q:'do an'}).length,1);assert.equal(L.events(a,{kind:'khac'}).length,3);
  assert.equal(L.group(L.events([a[1],a[1]]))[0].items[0].c,2);
});
test('chat: nội dung được thoát HTML, tin mình bên phải, đếm tin mới của người khác',()=>{
  const v={me:'a@x',total:3,chat:[{t:'25/12/2026 08:00',u:'b@x',n:'B',x:'<img src=x>'},{t:'25/12/2026 08:01',u:'a@x',n:'A',x:'ok'},{t:'25/12/2026 08:02',u:'b@x',n:'B',x:'mới'}]};
  const h=L.chatHtml(v);assert.doesNotMatch(h,/<img/);assert.equal((h.match(/is-me/g)||[]).length,1);assert.ok(h.indexOf('ok')<h.indexOf('mới'));
  assert.equal(L.unread(v,1),1);assert.equal(L.unread(v,3),0);assert.equal(L.unread(v,null),0);
});
test('tin chưa chắc đã gửi thì không mời gửi lại',()=>{
  assert.doesNotMatch(L.chatHtml({},[{id:1,x:'a',st:'unk',msg:'m'}]),/data-lg-redo/);assert.match(L.chatHtml({},[{id:1,x:'a',st:'err',msg:'m'}]),/data-lg-redo="1"/);
});
test('mở từ thẻ hồ sơ, đọc bằng claim_log, gửi bằng claim_chat; máy chủ nhận hai lệnh',()=>{
  assert.match(js,/data-lg-open="ls"/);assert.match(js,/data-lg-open="chat"/);assert.match(js,/dgJob\('claim_log',\{\},40\)/);assert.match(js,/dgJob\('claim_chat',/);
  assert.match(fs.readFileSync(__dirname+'/../supabase/migrations/20261225070000_tpax_jobs_kind_claim_log.sql','utf8'),/'claim_log','claim_chat'/);
});
test('TPAX để trống loại thao tác: phân nhóm theo nội dung thật',()=>{
  for(const [x,k] of [['Bắt đầu giám định chi tiết lần GĐ 2','gd'],['Đã bổ sung hồ sơ chứng từ: Số khung ','giay'],['Bộ phận tiếp nhận chuyển HS sang giám định','nhan'],['Lấy số hồ sơ: TPAX/1 với ước tổn thất 6,000,000','nhan'],['Trình duyệt phương án','duyet'],['Xóa hạng mục Cản trước','xoa'],['Mở hồ sơ bồi thường, chuyển giám định viên','nhan'],['Lưu ghi chú','khac']])assert.deepEqual(L.counts([{x,a:''}]),{[k]:1},x);
});
test('giờ tin chat dạng 14 số; tin xếp cũ trước mới sau',()=>{
  assert.deepEqual([L.when('20261218140155').day,L.when('20261218140155').hm],['2026-12-18','14:01']);
  assert.deepEqual(L.order([{t:'20261218140155',x:2},{t:'20261218140022',x:1}]).map(m=>m.x),[1,2]);
});
test('ảnh và tệp trong tin: đường dẫn khớp extension, trạng thái tải, thoát HTML',()=>{
  const m={id:'5',t:'20261218140022',x:'',f:[{n:'a.PNG',s:1},{n:'<b>.pdf',s:2},{n:'Tệp 3',s:3,m:1}]},v={chat:[m]};
  assert.equal(L.filePath('TPAX/X-1/2026/1','5',m.f[0]),'f/TPAX_X-1_2026_1/5_1.png');assert.equal(L.filesIn('S',v).length,2);
  let h=L.chatHtml(v,[],undefined,'S',()=>null);assert.match(h,/data-lg-get="f\/S\/5_1.png"/);assert.doesNotMatch(h,/<b>\.pdf/);assert.match(h,/Tệp lỗi, cần gửi lại/);
  h=L.chatHtml(v,[],undefined,'S',()=>({url:'https://x/"y'}));assert.match(h,/data-lg-img=/);assert.match(h,/href="https:\/\/x\/&quot;y"/);
});
test('extension cũ trả tin không có mã: app báo cần cập nhật',()=>{assert.match(js,/some\(x=>!x\.id\)\?'Extension trên máy trung gian là bản cũ/);});
test('bản extension cũ thì không gửi tin kèm tệp',async()=>{
  const code=js.slice(js.indexOf('  async function lgOld(){'),js.indexOf('  async function lgSend('));
  const old=v=>new Function('client',code+'return lgOld();')({from:t=>{const q={select:()=>q,eq:()=>q,limit:()=>q,maybeSingle:async()=>({data:t==='tpax_relay'?{device_id:'a'}:{version:v}})};return q;}});
  for(const [v,r] of [['1.35.124',true],['1.35.99',true],['1.35.125',false],['1.36.0',false],['2.0.0',false]])assert.equal(await old(v),r,v);
  assert.match(js,/if\(att\.length&&await lgOld\(\)\)throw/);
});
