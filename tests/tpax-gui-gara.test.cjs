const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),R=f=>fs.readFileSync(path.join(root,f),'utf8'),G=require(path.join(root,'tasco-tpax-gara-send.js'));
const c={so_hs:'TPAX/XCG-01/2026/0000011',bien_xe:'47A-000.11',ten_kh:'NGUYỄN VĂN A',gara:'Gara <b>',ma_trang_thai:'TPAX/TTHS/11'};
const view=o=>G.boxHtml({claim:c,state:{k:'new',text:''},pair:null,edit:null,err:'',...o});
test('b442 lời nhắn chỉ có biển số, không có tên chủ xe hay giá',()=>{
  assert.equal(G.message(c),'Em gửi Anh/Chị thông báo duyệt phương án sửa chữa và bảo lãnh thanh toán của xe 47A-000.11.');
});
test('b442 đang thử thì người nhận vẫn là Tài khoản chính, kể cả khi đã ghép',()=>{
  const h=view({pair:{loai:'nhom',ten:'Nhóm <x>'}});
  assert.match(h,/<b>Tài khoản chính<\/b>/);assert.match(h,/Đã ghép nhóm: Nhóm &lt;x&gt;/);assert.match(h,/data-gs-send>Gửi ngay/);
  assert.ok(!h.includes('Gara <b>'));assert.ok(!h.includes('NGUYỄN VĂN A'));
});
test('b442 sai trạng thái hoặc đã gửi thì không có nút gửi',()=>{
  assert.ok(!view({claim:{...c,ma_trang_thai:'TPAX/TTHS/09'}}).includes('data-gs-send'));
  assert.ok(!view({state:{k:'sent',text:'Đã gửi.'}}).includes('data-gs-send'));
});
test('b442 ghép nhóm có lời cảnh báo, ghép cá nhân thì không',()=>{
  assert.match(view({edit:{loai:'nhom',ten:''}}),/Mọi người trong nhóm/);
  assert.ok(!view({edit:{loai:'ca_nhan',ten:''}}).includes('Mọi người trong nhóm'));
});
test('b442 đã gửi thì khoá, không rõ kết quả thì bắt xem Zalo trước',()=>{
  assert.equal(G.sendState([{status:'error',result:'x'},{status:'done',result:'Đã gửi'}]).k,'sent');
  assert.equal(G.sendState([{status:'pending'}]).k,'wait');
  assert.equal(G.sendState([{status:'error',result:'CẦN KIỂM TRA ZALO: quá giờ'}]).k,'check');
  assert.equal(G.sendState([]).k,'new');assert.equal(G.MIN_EXT,200);
});
test('b442 nằm trong hồ sơ, không còn trang riêng',()=>{
  const m=R('mobile.html'),a=R('tasco-tpax-claims.js');
  assert.ok(m.includes('tasco-tpax-gara-send.js?v=444-gara-hoi-ngay'));assert.ok(m.includes('tasco-tpax-gara-send.css?v=444-gara-hoi-ngay'));
  assert.ok(a.includes('data-gs-box'));assert.ok(!a.includes('data-gs-open'));assert.match(a,/TascoTpaxGaraSend\?\.mount\(/);
});
test('b443 câu trả lời không nêu giá; không chắc thì không soạn',()=>{
  const q={bien_so:'47A00011'},one={so_hs:'a',bien_xe:'47A-000.11',ma_trang_thai:'TPAX/TTHS/06'};
  assert.equal(G.draft(q,[one]).text,'Tin tự động: xe 47A-000.11 đang chờ duyệt phương án sửa chữa, chưa có bảo lãnh.');
  const ok=G.draft(q,[{...one,ma_trang_thai:'TPAX/TTHS/11'},{...one,so_hs:'b',ma_trang_thai:'TPAX/TTHS/17'}]);
  assert.equal(ok.files,true);assert.match(ok.text,/đã duyệt bảo lãnh/);
  assert.equal(G.draft(q,[one,{...one,so_hs:'b'}]).text,undefined);
  assert.equal(G.draft(q,[]).claim,null);
  const h=G.hoiHtml([{q:{id:1,chat:'x <y>',noi_dung:'<img>',bien_so:'1'},d:G.draft(q,[]),st:{k:'new',text:''}}]);
  assert.ok(!h.includes('<img>'));assert.ok(!h.includes('data-gs-reply'));assert.equal(G.hoiHtml([]),'');
});
