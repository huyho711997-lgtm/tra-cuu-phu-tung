const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),R=f=>fs.readFileSync(path.join(root,f),'utf8'),G=require(path.join(root,'tasco-tpax-gara-send.js'));
const c={so_hs:'TPAX/XCG-01/2026/0000011',bien_xe:'47A-000.11',ten_kh:'NGUYỄN VĂN A',gara:'Gara <b>',so_tien:5e6};
test('b440 lời nhắn chỉ có biển số, không có tên chủ xe hay giá',()=>{
  assert.equal(G.message(c),'Em gửi Anh/Chị thông báo duyệt phương án sửa chữa và bảo lãnh thanh toán của xe 47A-000.11.');
});
test('b441 khi thử chỉ có một người nhận, tên gara được thoát ký tự',()=>{
  const h=G.detailHtml(c);assert.match(h,/Tài khoản chính/);assert.match(h,/data-gs-send=/);assert.match(G.detailHtml(c,{k:'sent',text:'x'}),/disabled>Đã gửi/);assert.ok(!h.includes('Gara <b>'));assert.ok(!h.includes('NGUYỄN VĂN A'));
});
test('b441 chỉ tạo lệnh gửi, không sửa hay xoá dữ liệu',()=>{
  const s=R('tasco-tpax-gara-send.js'),m=R('mobile.html');
  assert.ok(!/\.(update|upsert|rpc)\(/.test(s));assert.ok(!/from\([^)]*\)\.delete\(/.test(s));assert.equal(s.match(/\.insert\(/g).length,1);
  assert.ok(m.includes('tasco-tpax-gara-send.js?v=441-gui-ngay'));assert.ok(m.includes('tasco-tpax-gara-send.css?v=441-gui-ngay'));
  assert.match(R('tasco-tpax-claims.js'),/data-gs-open/);
});
test('b441 đã gửi thì khoá, không rõ kết quả thì bắt xem Zalo trước',()=>{
  assert.equal(G.sendState([{status:'error',result:'x'},{status:'done',result:'Đã gửi'}]).k,'sent');
  assert.equal(G.sendState([{status:'pending'}]).k,'wait');
  assert.equal(G.sendState([{status:'error',result:'CẦN KIỂM TRA ZALO: quá giờ'}]).k,'check');
  assert.equal(G.sendState([]).k,'new');
  assert.equal(G.MIN_EXT,200);
});
