'use strict';
// b434: thẻ soát giấy tờ gọn: mỗi mục cần soát một dòng tóm tắt, bấm mở lý do đầy đủ (48H02900, 30/12/2026).
const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs');
const soat=require('../tasco-tpax-soat.js');
const LY={
  phi:'Đã đóng phí nhưng thu ngày 06/10/2026, quá hạn thanh toán 23/09/2026.',
  dk_anh:'Lệch hiệu lực từ: hệ thống ghi 11/09/2025, ảnh ghi 10/09/2025. Chưa đối chiếu được số tem (ảnh không thấy rõ).',
  dk_xe:'Lệch số máy: hệ thống ghi VFCAFB255060055, ảnh ghi VFCFAB255060055.',
  tg:'Lệch địa điểm: TPAX ghi "DT6-84, Tỉnh Lâm Đồng", TBTN ghi "QL28 xã Đắk Ha, tỉnh Lâm Đồng". Khớp ngày giờ 4h30 09/12/2026.',
  gplx:'Số GPLX chưa chắc khớp (TBTN đọc được "670230083649", TPAX ghi "670230003649"); số đăng kiểm chưa chắc khớp (TBTN đọc được "XA 020191", TPAX ghi "XA-0020191"); số đăng kiểm: chưa đọc được trên ảnh đăng kiểm để so. Khớp hạng GPLX C1, biển số 48H 02900.',
  nn:'Lệch nơi xảy ra: TPAX ghi "DT6-84, Tỉnh Lâm Đồng", TBTN ghi "QL28 xã Đắk Ha, tỉnh Lâm Đồng". nguyên nhân chưa chắc khớp (TBTN đọc được "Vào ngày 9/12/2026. Tôi là Nguyễn Văn Trinh điều khiển xe 48H 02900 đi đường Sơn ... đoạn đường cua và lên dố...", TPAX ghi "Va vào ổ gà và leo lề vỉa hè").'
};
const T={phi:'Phí bảo hiểm',dk_anh:'Đối chiếu ảnh đăng kiểm',dk_xe:'Đăng kiểm đúng xe',tg:'TBTN: thời gian, địa điểm',gplx:'TBTN: GPLX, đăng kiểm, biển số',nn:'TBTN: diễn biến, nguyên nhân'};
const V={v:1,at:'2026-12-30T04:01:00Z',du:true,muc:[...Object.keys(LY).map(k=>({k,t:T[k],st:'soat',ly_do:LY[k]})),{k:'ok1',t:'Cà vẹt: chủ xe',st:'ok',ly_do:'Khớp.'}]};
test('tóm tắt một dòng theo ý chính, bỏ phần trích và ý "Khớp…"',()=>{
  const g=k=>soat.tom(LY[k]).gon;
  assert.equal(g('phi'),'Thu phí quá hạn thanh toán');
  assert.equal(g('dk_anh'),'Lệch hiệu lực từ · Chưa đối chiếu được số tem');
  assert.equal(g('dk_xe'),'Lệch số máy');
  assert.equal(g('tg'),'Lệch địa điểm');
  assert.equal(g('gplx'),'Số GPLX, số đăng kiểm chưa chắc khớp · Số đăng kiểm chưa đọc được');
  assert.equal(g('nn'),'Lệch nơi xảy ra · Nguyên nhân chưa chắc khớp');
});
test('tách ý ở ". " và "; " ngoài ngoặc kép: lời khai có dấu chấm vẫn là một ý',()=>{
  const y=soat.tom(LY.nn).y;assert.equal(y.length,2);assert.match(y[1].t,/^Nguyên nhân chưa chắc khớp \(TBTN đọc được "Vào ngày 9\/12\/2026\. Tôi là/);
  const t=soat.tom(LY.tg).y;assert.deepEqual(t.map(x=>x.khop),[false,true]);
  assert.deepEqual(soat.cau('A: 1.000.000 đ; B. C'),['A: 1.000.000 đ','B','C']);
});
test('lý do ngắn một ý: hiện nguyên văn, không có nút mở',()=>{
  for(const s of ['Hồ sơ chưa có ảnh GPLX.','GPLX hết hạn ngày 01/01/2026.','Lệch "tên"']){const r=soat.tom(s);assert.equal(r.mo,false);assert.equal(r.gon,s.replace(/\.$/,''));}
  assert.equal(soat.tom('').gon,'');
});
test('thẻ: mục thu gọn chỉ có tóm tắt, bấm mở mới có lý do đầy đủ; chữ được mã hóa',()=>{
  const I={chev:'<svg class="c"></svg>',ok:'<svg class="ok"></svg>'};
  const h=soat.html(V,{icons:I});
  assert.match(h,/6 mục cần soát/);assert.match(h,/1\/7 hợp lệ/);
  assert.equal((h.match(/data-soat-muc=/g)||[]).length,6);assert.match(h,/data-soat-muc="TBTN: thời gian, địa điểm" aria-expanded="false"/);
  assert.ok(!h.includes('VFCAFB255060055'),'chưa mở thì không hiện lý do dài');assert.ok(!h.includes('tp-soat-ct'));
  const m=soat.html(V,{icons:I,mo:{'Đăng kiểm đúng xe':true},vua:'Đăng kiểm đúng xe'});
  assert.match(m,/class="is-warn is-open"><button[^>]*aria-expanded="true"/);assert.match(m,/class="tp-soat-ct is-in"><li><i aria-hidden="true"><\/i><span>Lệch số máy: hệ thống ghi VFCAFB255060055/);
  const k=soat.html(V,{icons:I,mo:{'TBTN: thời gian, địa điểm':true}});assert.match(k,/<li class="is-khop"><svg class="ok"><\/svg><span>Khớp ngày giờ 4h30/);assert.ok(!k.includes('is-in'));
  const x=soat.html({...V,muc:[{t:'A <b>',st:'soat',ly_do:'Lệch x: "<i>"; y <u>. Z'}]},{mo:{'A <b>':true}});
  assert.ok(!/A <b>|<i>"|<u>/.test(x));assert.match(x,/data-soat-muc="A &lt;b&gt;"/);
});
test('app giữ mục đang mở theo hồ sơ, nạp bản mới',()=>{
  const c=readFileSync('tasco-tpax-claims.js','utf8'),m=readFileSync('mobile.html','utf8'),s=readFileSync('sw.js','utf8'),css=readFileSync('tasco-tpax-claims.css','utf8');
  assert.match(c,/open:sv\.soatAll,mo:sv\.soatMo,vua:sv\.soatVua,/);assert.match(c,/closest\('\[data-soat-muc\]'\)/);
  for(const f of ['tasco-tpax-soat.js?v=434-soat-gon','tasco-tpax-claims.js?v=464-bang-trang-thai','tasco-tpax-claims.css?v=464-bang-trang-thai'])assert.ok(m.includes(f),f);
  assert.ok(s.includes('tasco-tpax-soat.js?v=434-soat-gon'));assert.match(css,/\.tp-soat-ct\.is-in\{animation:tpSoatIn/);assert.match(css,/prefers-reduced-motion:reduce\)\{\.tp-soat-ct\.is-in\{animation:none/);
});
test('cấp ngoài cùng: mặc định chỉ còn đầu thẻ, bấm đầu thẻ mở danh sách; hàng Soát lại luôn hiện',()=>{
  const I={chev:'<svg class="c"></svg>',ok:'<svg class="ok"></svg>'};
  const g=soat.html(V,{icons:I,nguoi:'Nguyễn Quang Huy',run:{can:true}});
  assert.match(g,/class="tp-kl tp-soat is-wait is-gon"/);assert.match(g,/<header class="tp-soat-hd"><button type="button" data-soat-the aria-expanded="false"/);
  assert.match(g,/6 mục cần soát.*Người trình: Nguyễn Quang Huy.*1\/7 hợp lệ/);assert.match(g,/<div class="tp-soat-bd" hidden>/);assert.match(g,/data-soat-run/);
  assert.ok(g.indexOf('data-soat-run')>g.indexOf('</div>',g.indexOf('tp-soat-bd')),'Soát lại nằm ngoài phần thu gọn');
  const m=soat.html(V,{icons:I,the:true,theVua:true});assert.ok(!m.includes('is-gon'));assert.match(m,/aria-expanded="true"/);assert.match(m,/<div class="tp-soat-bd is-in">/);
  assert.ok(!soat.html(V,{icons:I,the:true}).includes('is-in'));
  // Tất cả hợp lệ: không có gì để thu, đầu thẻ không phải nút
  const ok=soat.html({...V,muc:[V.muc[6]]},{icons:I});assert.ok(!/data-soat-the|is-gon|tp-soat-bd/.test(ok));assert.match(ok,/Tất cả hợp lệ/);
  const c=readFileSync('tasco-tpax-claims.js','utf8');assert.match(c,/the:sv\.soatThe\?\?dgSoatN\(openSo\)>0,theVua:sv\.soatTheVua/);assert.match(c,/closest\('\[data-soat-the\]'\)\)\{[^}]*st\.soatThe=!\(st\.soatThe\?\?dgSoatN\(openSo\)>0\)/);
});
