const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'tasco-tpax-claims.js'),'utf8');
const css=fs.readFileSync(path.join(root,'tasco-tpax-claims.css'),'utf8');

/* b460: khung đầu hồ sơ TPAX xếp lại bằng lưới 5 hàng, ô số liệu gọn */
test('b460: khung đầu dùng lưới 5 vùng: trạng thái|nghiệp vụ, gara, GĐV, số HS|dự phòng, thanh xử lý',()=>{
  assert.match(css,/\.tp-detail \.tp-hero\.is-gon\{display:grid!important;grid-template-columns:minmax\(0,1fr\) minmax\(0,auto\);grid-template-areas:"st lh" "nm nm" "mt mt" "so dp" "br pc"/);
  for(const [sel,area] of [['\\.rm-dv-ht>\\.rm-st-chip','st'],['\\.rm-dv-ht>\\.tp-lh-tag','lh'],['\\.rm-dv-ht \\.rm-gname','nm'],['\\.rm-hbar \\.rm-dv-hs span','mt'],['\\.tp-hero-so','so'],['\\.tp-hero-dp','dp'],['\\.rm-hbar \\.rm-bar','br'],['\\.rm-hbar \\.rm-dv-hs b','pc']])
    assert.match(css,new RegExp('\\.tp-hero\\.is-gon '+sel+'\\{grid-area:'+area+'!important'),'vùng '+area);
});
test('b460: tên GĐV và ngày mở nằm hàng riêng, không bị cắt bởi trạng thái; tên gara tối đa 2 dòng',()=>{
  assert.match(css,/\.rm-hbar \.rm-dv-hs span\{grid-area:mt!important;display:flex;[^}]*text-align:left!important/);
  assert.match(css,/\.rm-dv-ht \.rm-gname\{grid-area:nm!important;[^}]*-webkit-line-clamp:2!important/);
});
test('b460: ô số liệu có nhãn Số hồ sơ / Dự phòng, vẫn bấm sao chép và chỉnh dự phòng như cũ',()=>{
  assert.match(css,/\.tp-hero\.is-gon \.tp-hero-so::before\{content:"Số hồ sơ";grid-area:l\}/);
  assert.match(css,/\.tp-hero\.is-gon \.tp-hero-dp::before\{content:"Dự phòng";grid-area:l\}/);
  assert.ok(js.includes('class="tp-hero-so" data-so-copy="\'+esc(r.so_hs)+\'"'));
  assert.ok(js.includes('class="tp-hero-dp" data-hero-dp data-dp-edit'));
  assert.ok(js.includes('data-st-open'));
});
test('b460: số hồ sơ chỉ xuống dòng sau dấu "/", gạch nối không ngắt, sao chép lấy số gốc',()=>{
  const expr="esc(String(r.so_hs).replace(/^TPAX\\//,'')).split('-').join('\\u2011').split('/').join('/<wbr>')";
  assert.ok(js.includes("<b>'+"+expr+"+'</b>"),'hiển thị số HS trong thẻ đầu');
  const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const f=new Function('esc','r','return '+expr);
  assert.equal(f(esc,{so_hs:'TPAX/XCG-01/2026/0011515'}),'XCG\u201101/<wbr>2026/<wbr>0011515');
  assert.equal(f(esc,{so_hs:'<x>'}),'&lt;x&gt;');
  assert.ok(js.includes('class="tp-hero-so" data-so-copy="\'+esc(r.so_hs)+\'"'),'sao chép vẫn lấy số gốc');
});
test('b460: mobile.html nạp bản mới',()=>{
  const m=fs.readFileSync(path.join(root,'mobile.html'),'utf8');
  assert.ok(m.includes('tasco-tpax-claims.css?v=464-bang-trang-thai'));
  assert.ok(m.includes('tasco-tpax-claims.js?v=464-bang-trang-thai'));
});
