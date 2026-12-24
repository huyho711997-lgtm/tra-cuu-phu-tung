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
  assert.match(js,/data-lg-open="ls"/);assert.match(js,/data-lg-open="chat"/);assert.match(js,/dgJob\('claim_log',\{\},40\)/);assert.match(js,/dgJob\('claim_chat',\{text\},60\)/);
  assert.match(fs.readFileSync(__dirname+'/../supabase/migrations/20261225070000_tpax_jobs_kind_claim_log.sql','utf8'),/'claim_log','claim_chat'/);
});
test('TPAX để trống loại thao tác: phân nhóm theo nội dung thật',()=>{
  for(const [x,k] of [['Bắt đầu giám định chi tiết lần GĐ 2','gd'],['Đã bổ sung hồ sơ chứng từ: Số khung ','giay'],['Bộ phận tiếp nhận chuyển HS sang giám định','nhan'],['Lấy số hồ sơ: TPAX/1 với ước tổn thất 6,000,000','nhan'],['Trình duyệt phương án','duyet'],['Xóa hạng mục Cản trước','xoa'],['Mở hồ sơ bồi thường, chuyển giám định viên','nhan'],['Lưu ghi chú','khac']])assert.deepEqual(L.counts([{x,a:''}]),{[k]:1},x);
});
