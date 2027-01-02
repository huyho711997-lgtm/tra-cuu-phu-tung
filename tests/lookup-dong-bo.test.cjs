/* b478: màn Tra cứu phụ tùng đồng bộ kiểu với Hồ sơ TPAX (anh đã duyệt ảnh demo 02/01/2027) */
const fs=require('node:fs'),path=require('node:path');
const test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
const sec=html.slice(html.indexOf('<section id="traCuuSection"'),html.indexOf('<section id="lookupResultsSection"'));
const css=(html.match(/<style id="tascoLookupSync">([\s\S]*?)<\/style>/)||[])[1]||'';

test('Cài đặt mô hình AI nằm ở nút bánh răng trên đầu trang, trước nút Trang chủ',()=>{
  const top=sec.slice(sec.indexOf('ws-journey-top'),sec.indexOf('ws-journey-heading'));
  const gear=top.indexOf('lookup-head-cfg'),home=top.indexOf('aria-label="Về trang chủ"');
  assert.ok(gear>0&&home>gear,'bánh răng phải đứng trước nút Trang chủ');
  assert.match(top,/class="lookup-ai-settings lookup-head-cfg" onclick="TascoRegistrationOCR\.openSettings\(\)" aria-label="Cài đặt mô hình AI"/);
  assert.equal((sec.match(/class="lookup-ai-settings/g)||[]).length,1,'không còn dòng Cài đặt mô hình AI riêng trong khung');
});
test('tài khoản không dùng AI không thấy nút bánh răng (dùng chung luật ẩn .lookup-ai-settings)',()=>{
  assert.match(html,/html:not\(\.tasco-ai-on\) :is\([^)]*\.lookup-ai-settings/);
});
test('giữ nguyên các nút và ô chức năng tra cứu',()=>{
  for(const id of ['searchInput','btnHang','multiHieuBtn','btnNam','btnLookupSearch','btnExactPartName','btnAiSearch','searchMic','searchClear'])
    assert.ok(sec.includes('id="'+id+'"'),id);
  assert.match(sec,/onclick="TascoSmartSearch\.search\(\)"/);
  assert.match(sec,/onclick="clearFilters\(\)"/);
});
test('khối CSS dùng cùng kích thước với Hồ sơ TPAX',()=>{
  assert.ok(css,'có khối tascoLookupSync');
  assert.match(css,/#traCuuSection \.ws-journey-hero\{min-height:0;padding:calc\(12px \+ env\(safe-area-inset-top,0px\)\) 20px 42px;border-radius:0 0 26px 26px\}/);
  assert.match(css,/#traCuuSection \.ws-search-panel\{margin:-24px 12px 0;padding:12px;border-radius:20px/);
  assert.match(css,/#traCuuSection \.ws-search-field\{height:50px;[^}]*border:1px solid var\(--ws-line\);border-radius:16px;background:var\(--ws-surface\)/);
  assert.match(css,/html\.dark .*#traCuuSection #searchInput\{background:transparent!important\}/);
});
test('tên xe dài vẫn đọc được: Hãng một hàng, Dòng và Năm chung hàng, chữ cắt bằng dấu ba chấm',()=>{
  assert.match(css,/\.ws-filter-grid\{grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
  assert.match(css,/\.ws-filter-grid>#btnHang\{grid-column:1\/-1/);
  assert.match(css,/\.ws-filter-grid small\{[^}]*text-overflow:ellipsis;white-space:nowrap\}/);
});
test('máy hẹp dưới 360px: nút Đặt lại thu về biểu tượng, chữ vẫn còn cho trình đọc màn hình',()=>{
  assert.match(css,/@media\(max-width:359px\)\{[^\n]*\.ws-secondary\{width:48px;padding:0\}[^\n]*\.ws-secondary span\{position:absolute;width:1px;height:1px/);
  assert.match(sec,/class="ws-secondary" onclick="clearFilters\(\)" aria-label="Xóa bộ lọc"/);
});
