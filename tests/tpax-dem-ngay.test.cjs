// b457: thẻ đếm ngày ở chân thẻ hồ sơ (số ngày từ ngày mở tới hôm nay, đổi màu theo mốc 7/15/30 ngày)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);const j=src.indexOf(b,i);assert.ok(j>i,b);return src.slice(i,j);};
const ctx={isWaitingApproval:t=>/^chờ duyệt|^chờ lãnh đạo/i.test(String(t||''))};
vm.createContext(ctx);vm.runInContext(take('  function ageDays(','  /* b337:')+';this.days=ageDays;this.html=ageHtml;',ctx);
const NOW=new Date(2026,11,31,21,25);
const row=(ngay,st='Chờ giám định chi tiết')=>({ngay_mo:ngay,trang_thai:st});
test('đếm theo ngày lịch từ ngày mở tới hôm nay',()=>{
  assert.equal(ctx.days('2026-11-30',NOW),31);
  assert.equal(ctx.days('2026-12-31',NOW),0);
  assert.equal(ctx.days('2026-12-30T23:59:00',new Date(2026,11,31,0,1)),1);
  assert.equal(ctx.days('2027-01-02',NOW),0,'ngày mở ở tương lai (lệch giờ máy) không ra số âm');
  assert.equal(ctx.days('',NOW),null);assert.equal(ctx.days(null,NOW),null);assert.equal(ctx.days('31/12/2026',NOW),null);
});
test('qua năm và tháng 2 vẫn đúng',()=>{
  assert.equal(ctx.days('2026-12-25',new Date(2027,0,3,8)),9);
  assert.equal(ctx.days('2028-02-28',new Date(2028,2,1,8)),2);
});
test('mức màu theo mốc 7, 15, 30 ngày; hôm nay hiện "Hôm nay"',()=>{
  const lv=n=>/is-l(\d)/.exec(ctx.html(row(new Date(Date.UTC(2026,11,31)-n*864e5).toISOString().slice(0,10)),NOW))[1];
  assert.deepEqual([0,6,7,14,15,29,30,120].map(lv),['1','1','2','2','3','3','4','4']);
  assert.match(ctx.html(row('2026-12-31'),NOW),/>Hôm nay<\/small>$/);
  assert.match(ctx.html(row('2026-11-30'),NOW),/aria-label="Mở được 31 ngày"[^]*>31 ngày<\/small>$/);
});
test('hồ sơ đã xong hoặc đã hủy không hiện; đang chờ duyệt (kể cả chờ duyệt hủy) vẫn đếm',()=>{
  for(const st of ['Hoàn thành','Đã bồi thường','Đã thanh toán','HSBT hủy','Hủy hồ sơ','Từ chối bồi thường'])assert.equal(ctx.html(row('2026-11-30',st),NOW),'',st);
  for(const st of ['Chờ duyệt hủy','Chờ duyệt PASC','Đã duyệt bảo lãnh','Chờ giám định hiện trường'])assert.match(ctx.html(row('2026-11-30',st),NOW),/dr-age/,st);
  assert.equal(ctx.html({trang_thai:'Chờ giám định chi tiết'},NOW),'','không có ngày mở thì không hiện');
});
test('thẻ đặt ngay trước ngày mở ở chân thẻ, có màu cho chế độ tối và app đã nạp bản mới',()=>{
  assert.match(src,/\+ageHtml\(r\)\+'<small>'\+dmy\(r\.ngay_mo\)/);
  for(const k of [1,2,3,4]){assert.match(css,new RegExp('#tpaxPage \\.dr-age\\.is-l'+k+'\\{'));assert.match(css,new RegExp('html\\.dark #tpaxPage \\.dr-age\\.is-l'+k+'\\{'));}
  const m=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
  for(const f of ['tasco-tpax-claims.js?v=464-bang-trang-thai','tasco-tpax-claims.css?v=464-bang-trang-thai'])assert.ok(m.includes(f),f);
});
