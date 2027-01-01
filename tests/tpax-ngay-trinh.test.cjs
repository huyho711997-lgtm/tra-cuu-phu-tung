// b458: ngày trình của tờ trình đang chờ duyệt (duyet.trinh) và số ngày đã chờ, ở cuối hàng cấp duyệt trên thẻ hồ sơ
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);const j=src.indexOf(b,i);assert.ok(j>i,b);return src.slice(i,j);};
const ctx={esc:s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'),isWaitingApproval:()=>false};
vm.createContext(ctx);vm.runInContext(take('  function ageDays(','  /* b337:')+';this.th=trinhHtml;',ctx);
const NOW=new Date(2026,11,31,23,5);
test('trình ngày trước: hiện ngày và số ngày đã chờ, cùng năm thì bỏ năm',()=>{
  const h=ctx.th({trinh:'30/12/2026 16:05',nguoi:'Huỳnh Văn Phúc'},NOW);
  assert.match(h,/Trình 30\/12<b>1 ngày<\/b><\/small>$/);
  assert.match(h,/aria-label="Trình lúc 30\/12\/2026 16:05 · Huỳnh Văn Phúc · đã chờ 1 ngày"/);
  assert.match(ctx.th({trinh:'28/12/2025 08:00'},NOW),/Trình 28\/12\/25<b>368 ngày<\/b>/);
});
test('trình hôm nay: hiện giờ trình và "Hôm nay"',()=>{
  assert.match(ctx.th({trinh:'31/12/2026 19:42'},NOW),/Trình 19:42<b>Hôm nay<\/b>/);
  assert.match(ctx.th({trinh:'31/12/2026'},NOW),/Trình 31\/12<b>Hôm nay<\/b>/,'không có giờ thì hiện ngày');
});
test('mức màu số ngày đã chờ: 0–1 thường, 2–3 vàng, từ 4 đỏ',()=>{
  const lv=d=>/is-w(\d)/.exec(ctx.th({trinh:d+'/12/2026 09:00'},NOW))[1];
  assert.deepEqual(['31','30','29','28','27','20'].map(lv),['1','1','2','2','3','3']);
});
test('không có hoặc sai định dạng ngày trình thì không hiện; tên người trình được thoát ký tự',()=>{
  for(const d of [null,{},{trinh:''},{trinh:'2026-12-30'},{trinh:'abc'}])assert.equal(ctx.th(d,NOW),'');
  assert.doesNotMatch(ctx.th({trinh:'30/12/2026 16:05',nguoi:'<b>"x"'},NOW),/<b>"x"/);
});
test('gắn vào hàng cấp duyệt, có màu chế độ tối, thanh LV co lại khi chật',()=>{
  assert.match(src,/Chờ duyệt LV'\+esc\(d\.cho\)\+'<\/small>'\+trinhHtml\(d\)\+'<\/span>'/);
  for(const k of [1,2,3]){assert.match(css,new RegExp('#tpaxPage \\.dr-trinh\\.is-w'+k+'\\{'));assert.match(css,new RegExp('html\\.dark #tpaxPage \\.dr-trinh\\.is-w'+k+'\\{'));}
  assert.match(css,/\.dr-lvrow \.dr-lv em\{flex:0 1 22px;min-width:9px\}/);
  const m=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
  for(const f of ['tasco-tpax-claims.js?v=464-bang-trang-thai','tasco-tpax-claims.css?v=464-bang-trang-thai'])assert.ok(m.includes(f),f);
});
