const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const R=require('../tasco-tpax-review.js');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');

const TT=[{ten:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:20261223023719,lh_nv:'VCX_MAIN',muc_do_ten:'Vỡ',chinh_hang:'K'}];
const rec=()=>({so_hs:'TPAX/T/1',bien_xe:'93C15668',gara:'Gara Quang Minh',detail:{ho_so:{hang_xe_ten:'FORD',hieu_xe_ten:'RANGER',nam_sx:2022}},ton_that:JSON.parse(JSON.stringify(TT))});
function render(s,extra){
  const state=Object.assign({s,loaded:true,ref:new Map(),saved:s?R.stamp(s):''},extra||{});
  const ctx={RV:()=>R,RVI:{shield:'<svg/>',ai:'<svg/>',cam:'<svg/>',warn:'<svg/>',save:'<svg/>',ok:'<svg/>'},esc:String,rvGet:()=>state,openSo:'TPAX/T/1',rvBgPhotos:()=>[{}],LOAI_S:{PT:'PT',NC:'NC',SON:'Sơn'}};
  vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('  function rvRefHtml('),src.indexOf('  function rvPaint(')),ctx);
  return {h:ctx.rvHtml(rec()),ctx,state};
}

test('b161 Làm PASC: mỗi dòng là một thẻ bấm được, không còn ô nhập nhỏ trong danh sách', ()=>{
  const s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Gương phải',loai:'PT',sl:1,tien:900000}]},rec());
  s.lines[0].duyet=1800000;s.lines[0].rate=10;
  const {h}=render(s);
  assert.equal((h.match(/<li class="tp-dg-c tp-pasc-c/g)||[]).length,2);
  assert.equal((h.match(/data-rv-edit="/g)||[]).length,2);
  assert.doesNotMatch(h,/data-rv-duyet|data-rv-rate|tp-pasc-money/);
  assert.match(h,/<b>1\.800\.000<\/b><small class="tp-dg-dx">2\.000\.000<\/small><small>giảm 10%<\/small>/);
  assert.match(h,/tp-pasc-c is-warn[\s\S]*Chưa ghép hạng mục/);
  assert.match(h,/Phụ tùng/);
});

test('b161 Làm PASC: tổng chưa đủ dữ liệu ghi "Chưa tính" và lý do, không hiện dấu gạch', ()=>{
  const s=R.build({lines:[{ten:'Gương phải',loai:'PT',sl:1,tien:900000}]},rec());
  const {h}=render(s);
  assert.match(h,/<dd class="is-na">Chưa tính<\/dd>/);
  assert.match(h,/Còn 1 dòng cần xử lý/);
  assert.match(h,/1 cần ghép hạng mục/);
  assert.doesNotMatch(h,/<dd>—<\/dd>|− —/);
  assert.match(h,/điểm cần sửa trước khi ghi/);
});

test('b161 Làm PASC: chưa có dòng thì có màn trống với nút đọc bằng AI, ảnh từ máy, nhập tay', ()=>{
  const {h}=render(null);
  assert.match(h,/tp-pasc-empty-card/);
  assert.match(h,/data-rv-ai[^>]*>[^]*Đọc báo giá bằng AI \(1 ảnh\)/);
  assert.match(h,/data-rv-pick/);assert.match(h,/data-rv-add/);assert.match(h,/data-rv-file/);
  assert.doesNotMatch(h,/Đọc bảng giá TPAX trực tiếp chưa bật/);
});

test('b161 Làm PASC: giá kho trên thẻ không có nút (thẻ là một nút), nút Dùng nằm trong bảng sửa dòng; ô nhập 16px', ()=>{
  const s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000}]},rec());
  const {ctx}=render(s);
  const k=ctx.rvRefHtml(s.lines[0],{price:1500000,n:2,total:2,min:1500000,max:1520000});
  assert.match(k,/<small class="tp-pasc-kho is-high" data-rv-ref="[^"]+">Kho 1\.500\.000 · cao hơn 500\.000<\/small>/);
  assert.doesNotMatch(k,/<button/);
  assert.match(src,/data-e-kho="'\+a\.price\+'">Dùng<\/button>/);
  assert.match(src,/const kb=e\.target\.closest\('\[data-e-kho\]'\);if\(kb\)\{l\.duyet=Number\(kb\.dataset\.eKho\);setField\('duyet'\);refresh\(\);return;\}/);
  assert.match(css,/\.tp-rv-es \.tp-in,\.tp-rv-es input\{font-size:16px\}/);
  assert.match(css,/\.tp-pasc-gg-in input\{[^}]*font-size:16px/);
});

test('b185 Làm PASC: chọn được hạng mục phụ; dòng phụ cộng vào hạng mục đã chọn, chỉ cần xác nhận', ()=>{
  const r=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Ốp cản trước',loai:'PT',sl:1,tien:300000}]},r);
  assert.equal(s.lines[1].phu,true,'AI ghép Ốp cản trước là hạng mục phụ của Cản trước');
  const p=R.pascPlan(s,r);
  assert.equal(p.issues.length,0);assert.equal(p.complete,true);
  assert.equal(p.rows.length,1);assert.equal(p.rows[0].cost.PT.gara,2300000);
  assert.match(p.notes.join(' '),/Ốp cản trước: hạng mục phụ, cộng vào "Cản trước"/);
  const {h}=render(s);
  assert.match(h,/tp-pasc-phutag">Phụ<\/span><span class="tp-dg-severity">của Cản trước/);
  assert.doesNotMatch(h,/tp-pasc-c is-warn/);
  assert.match(h,/1 điểm cần xác nhận/);
  assert.match(src,/data-ephu-v="1">Hạng mục phụ<\/button>/);
  assert.match(src,/const pv=e\.target\.closest\('\[data-ephu-v\]'\);if\(pv\)\{l\.phu=pv\.dataset\.ephuV==='1';/);
  assert.match(src,/const h=found\[0\],[^\n]*l\.lh_nv=h\.lh_nv\|\|'';l\.muc_do_ten=l\.phu\?'Chưa xác định'/,'chọn hạng mục không xoá lựa chọn phụ');
});

test('b187 Làm PASC: lựa chọn chính/phụ luôn hiện, danh sách hạng mục có nút "Ghép làm phụ" ở từng mục', ()=>{
  assert.match(src,/data-map-as="0"><b>/);
  assert.match(src,/class="pe-pick-phu"'\+k\+' data-map-as="1"[^>]*>Ghép làm phụ<\/button>/);
  assert.match(src,/if\(mb\.dataset\.mapAs\)l\.phu=mb\.dataset\.mapAs==='1';/);
  assert.match(src,/q\('\[data-pe-phu\]'\)\.hidden=false;/);
  assert.doesNotMatch(src,/q\('\[data-pe-phu\]'\)\.hidden=!matched/);
  assert.match(src,/querySelectorAll\('\[data-map-row\]'\)\.forEach\(r=>r\.hidden=/);
});
