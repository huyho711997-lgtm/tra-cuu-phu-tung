const test=require('node:test'),assert=require('node:assert/strict'),M=require('../tasco-tpax-mail.js');
const row={bien_xe:'50E-491.50',so_hs:'TPAX/XCG-01/2026/0011028',gara:'Gara A'};
test('mẫu xin ảnh cấp đơn: đúng người nhận, tiêu đề là biển số, không CC, không nội dung',()=>{assert.deepEqual(M.template('opes',row),{to:'claimxcg@opes.com.vn',subject:'50E49150',body:''});});
test('mẫu khác để trống người nhận',()=>{for(const k of ['bs','bg','gt']){const t=M.template(k,row);assert.equal(t.to,'');assert.match(t.body,/Trân trọng/);assert.ok(M.check(t).err);}});
test('soát thư trước khi gửi',()=>{assert.equal(M.check({to:'a@b.vn, c@d.vn',subject:'x',body:''}).mail.to,'a@b.vn; c@d.vn');assert.equal(M.check({to:'a',subject:'x'}).at,'to');assert.equal(M.check({to:'a@b.vn',subject:' '}).at,'subject');assert.equal(M.check({to:'a@b.vn',subject:'x',body:'y'.repeat(1501)}).at,'body');});
test('chỉ chủ hộp thư',async()=>{const c=id=>({auth:{getSession:async()=>({data:{session:{user:{id}}}})}});assert.equal(await M.isOwner(c(M.OWNER)),true);assert.equal(await M.isOwner(c('z')),false);});
test('trang Hộp thư: mục ở trang chủ ẩn sẵn và chỉ mở cho chủ hộp thư',()=>{const fs=require('fs'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8'),claims=fs.readFileSync(__dirname+'/../tasco-tpax-claims.js','utf8');assert.match(html,/data-mail-owner hidden onclick="window\.TascoTpaxClaims\?\.openMail\(\)"/);assert.match(claims,/openMail,mailAccess/);assert.equal(typeof M.openPage,'function');assert.equal(typeof M.paintEntry,'function');});

test('link ảnh cấp đơn: chỉ lấy link https của opes.com.vn trong thư từ OPES',()=>{
  const from='OPES <claimxcg@opes.com.vn>';
  assert.deepEqual(M.opesLinks({from,body:'Xem ảnh: https://url.opes.com.vn/abc. Trân trọng',links:['https://url.opes.com.vn/abc','https://evil.com/x','http://url.opes.com.vn/y','https://opes.com.vn.evil.com/z']}),['https://url.opes.com.vn/abc']);
  assert.deepEqual(M.opesLinks({from:'a@gmail.com',body:'https://url.opes.com.vn/abc'}),[]);
});

test('thư OPES: nút theo tên ảnh, tách đơn còn hiệu lực và đơn hết hạn',()=>{
  const u='https://url.opes.com.vn/';
  const g=M.opesGroups({from:'duong.le@opes.com.vn',body:['Thông tin GCN, ảnh cấp đơn của hợp đồng còn hiệu lực tính đến hiện tại:','Chứng nhận bảo hiểm :',u+'a.pdf','FRONT_LEFT_VIEW.png : '+u+'b','Tình trạng thanh toán phí: Paid','Thông tin GCN, ảnh cấp đơn hợp đồng cũ đã hết hiệu lực trong năm 2026','REAR_RIGHT_VIEW.png '+u+'c'].join('\n'),links:[u+'a.pdf',u+'b']});
  assert.deepEqual(g.map(x=>[x.title,x.fee,x.items.map(i=>i.name)]),[['Đơn còn hiệu lực','Tình trạng thanh toán phí: Paid',['Giấy chứng nhận','Trước trái']],['Đơn đã hết hiệu lực · 2026','',['Sau phải']]]);
});
