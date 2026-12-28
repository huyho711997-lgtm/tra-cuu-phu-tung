/* b393: cảnh báo máy trung gian là nút tam giác trên thanh đầu (cạnh Cài đặt), bấm mở bảng chi tiết; bỏ dải vàng chiếm chỗ dưới thẻ đầu */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const H=require('../tasco-tpax-health.js');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8'),css=fs.readFileSync('tasco-tpax-claims.css','utf8'),hs=fs.readFileSync('tasco-tpax-health.js','utf8');
const erp={k:'erp',t:'Máy trung gian không vào được ERP',x:'Lỗi lúc 12:17. Ảnh cấp đơn chưa lấy được.'};
const ses={k:'session',t:'Phiên TPAX đã hết',x:'Từ 09:48 · đồng bộ đang dừng',since:'2026-12-28T02:48:00Z'};

test('không có lỗi thì bảng rỗng (nút ẩn)',()=>{assert.equal(H.html([]),'');assert.equal(H.label([]),'Máy trung gian ổn');});
test('bảng giữ đủ tiêu đề, giờ lỗi và nội dung như dải cũ',()=>{
  const h=H.html([erp],Date.parse('2026-12-28T06:40:00Z'));
  assert.ok(h.includes('Máy trung gian không vào được ERP'));
  assert.ok(h.includes('Lỗi lúc 12:17. Ảnh cấp đơn chưa lấy được.'));
  assert.ok(h.includes('1 cảnh báo'));assert.ok(h.includes('Kiểm tra lúc'));
  assert.ok(!h.includes('data-tp-login'),'lỗi ERP không có nút đăng nhập');
});
test('hết phiên vẫn có nút Đăng nhập kèm mốc since, mức đỏ',()=>{
  const h=H.html([ses,erp]);
  assert.ok(h.includes('<button type="button" data-tp-login data-since="2026-12-28T02:48:00Z">Đăng nhập</button>'));
  assert.ok(h.includes('2 cảnh báo'));assert.ok(h.includes('class="is-bad"'));
  assert.equal(H.tone([erp]),'warn');assert.equal(H.tone([erp,ses]),'bad');assert.equal(H.tone([{k:'off'}]),'bad');assert.equal(H.tone([{k:'tab'}]),'warn');
  assert.equal(H.label([ses,erp]),'Cảnh báo máy trung gian: 2 lỗi');
});
test('nội dung được thoát ký tự',()=>{assert.ok(!H.html([{k:'erp',t:'<b>x</b>',x:'"y"'}]).includes('<b>x</b>'));});
test('thanh đầu có nút cảnh báo trước nút Cài đặt, bảng chi tiết cùng chỗ với menu Cài đặt; bỏ dải trong khung tìm kiếm',()=>{
  assert.ok(src.includes("<span>TASCO DLK · HỒ SƠ TPAX</span>'+tpHealthBtnHtml()+tpCfgBtnHtml()+'"));
  assert.ok(src.includes('data-tp-health hidden><button type="button" data-tp-health-btn'));
  assert.ok(src.includes('data-tp-health-menu hidden></div>'));
  assert.ok(!src.includes('class="tp-hl"'),'không còn dải cảnh báo dưới thẻ đầu');
  assert.ok(src.includes("root.TascoTpaxHealth?.start(ov.querySelector('[data-tp-health]'),client)"));
  assert.ok(!/\.tp-hl[-{ \[]/.test(css),'đã bỏ CSS dải cũ');
});
test('nút chỉ hiện khi có lỗi, đóng khi bấm ra ngoài hoặc Esc, dừng sạch khi đóng trang',()=>{
  assert.ok(hs.includes('box.hidden=!last.length'));
  assert.ok(hs.includes("addEventListener('click',onDoc,true)")&&hs.includes("removeEventListener('click',onDoc,true)"));
  assert.ok(hs.includes("ev.key==='Escape'"));
  assert.ok(!hs.includes('ev.stopPropagation'),'để trang tự đóng menu Cài đặt khi bấm nút cảnh báo');
});
test('CSS: nút sáng/tối, số đếm, bảng; có tắt hiệu ứng khi giảm chuyển động',()=>{
  for(const sel of ['#tpaxPage .tp-hb>button{','#tpaxPage .tp-hb>button[data-tone="bad"]{','#tpaxPage .tp-hb>button>em{','#tpaxPage>.tp-hb-menu{','#tpaxPage .tp-hb-row>button{','html.dark #tpaxPage .tp-hb-row>i{'])assert.ok(css.includes(sel),sel);
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce){#tpaxPage .tp-hb>button'));
});
test('mobile.html nạp bản mới, service worker đổi bản cache',()=>{
  const html=fs.readFileSync('mobile.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
  const v=re=>+((re.exec(html)||[])[1]||0);
  assert.ok(v(/tasco-tpax-claims\.css\?v=(\d+)/)>=393&&v(/tasco-tpax-claims\.js\?v=(\d+)/)>=393&&v(/tasco-tpax-health\.js\?v=(\d+)/)>=393);
  assert.ok(/tasco-tpax-health\.js\?v=(\d+)/.exec(sw)[1]>=393);
  assert.ok(+((/const CACHE_VERSION = 'v(\d+)';/.exec(sw)||[])[1])>=448);
});
