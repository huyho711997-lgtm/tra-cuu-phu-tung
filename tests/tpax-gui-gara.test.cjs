const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),R=f=>fs.readFileSync(path.join(root,f),'utf8'),G=require(path.join(root,'tasco-tpax-gara-send.js'));
const c={so_hs:'TPAX/XCG-01/2026/0000011',bien_xe:'47A-000.11',ten_kh:'NGUYỄN VĂN A',gara:'Gara <b>',so_tien:5e6};
test('b440 lời nhắn chỉ có biển số, không có tên chủ xe hay giá',()=>{
  assert.equal(G.message(c),'Em gửi Anh/Chị thông báo duyệt phương án sửa chữa và bảo lãnh thanh toán của xe 47A-000.11.');
});
test('b440 khi thử chỉ có một người nhận, nút gửi còn khoá, tên gara được thoát ký tự',()=>{
  const h=G.detailHtml(c);assert.match(h,/Tài khoản chính/);assert.match(h,/class="gs-go" disabled/);assert.ok(!h.includes('Gara <b>'));assert.ok(!h.includes('NGUYỄN VĂN A'));
});
test('b440 màn chỉ đọc dữ liệu và đã nạp vào app',()=>{
  const s=R('tasco-tpax-gara-send.js'),m=R('mobile.html');
  assert.ok(!/\.(insert|update|upsert|delete|rpc)\(/.test(s));
  assert.ok(m.includes('tasco-tpax-gara-send.js?v=440-gui-gara'));assert.ok(m.includes('tasco-tpax-gara-send.css?v=440-gui-gara'));
  assert.match(R('tasco-tpax-claims.js'),/data-gs-open/);
});
