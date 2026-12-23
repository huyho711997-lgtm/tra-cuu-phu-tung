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

test('b185 Làm PASC: gộp dòng chi tiết vào hạng mục chính; chỉ cần xác nhận', ()=>{
  const r=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Ốp cản trước',loai:'PT',sl:1,tien:300000}]},r);
  assert.equal(s.lines[1].phu,true,'AI gộp Ốp cản trước vào Cản trước');
  const p=R.pascPlan(s,r);
  assert.equal(p.issues.length,0);assert.equal(p.complete,true);
  assert.equal(p.rows.length,1);assert.equal(p.rows[0].cost.PT.gara,2300000);
  assert.match(p.notes.join(' '),/Ốp cản trước: chi tiết gộp vào "Cản trước"/);
  const {h}=render(s);
  assert.match(h,/tp-pasc-phutag">Gộp vào<\/span><span class="tp-dg-severity">Cản trước/);
  assert.doesNotMatch(h,/tp-pasc-c is-warn/);
  assert.match(h,/1 điểm cần xác nhận/);
  assert.match(src,/data-ephu-v="1">Gộp vào hạng mục<\/button>/);
  assert.match(src,/const pv=e\.target\.closest\('\[data-ephu-v\]'\);if\(pv\)\{l\.phu=pv\.dataset\.ephuV==='1';/);
});

test('b187 Làm PASC: cách ghép luôn hiện (trừ hạng mục phụ TPAX), danh sách có nút "Gộp vào" từng mục', ()=>{
  assert.match(src,/data-map-as="0"><b>/);
  assert.match(src,/class="pe-pick-phu"'\+k\+' data-map-as="1"[^>]*>Gộp vào<\/button>/);
  assert.match(src,/if\(mb\.dataset\.mapAs\)l\.phu=mb\.dataset\.mapAs==='1';if\(R\.isPhuItem\(h\)\)l\.phu=false;/);
  assert.match(src,/q\('\[data-pe-phu\]'\)\.hidden=isPhu;/);
  assert.match(src,/querySelectorAll\('\[data-map-row\]'\)\.forEach\(r=>r\.hidden=/);
});

test('b188 Làm PASC: bảng Hạng mục phụ (mục loại PHU của TPAX) tách riêng; mục phụ có trên TPAX chưa có giá hiện để thêm', ()=>{
  const r=rec();const sdt=r.ton_that[0].so_id_doi_tuong;
  r.ton_that.push({ten:'Công thay thế phụ tùng',hang_muc:'TPAX/HMTT/XCG/1371',so_id_doi_tuong:sdt,lh_nv:'VCX_MAIN',muc_do_ten:'Chưa xác định',loai:'PHU'});
  r.ton_that.push({ten:'Keo kính',hang_muc:'TPAX/HMTT/XCG/0584',so_id_doi_tuong:sdt,lh_nv:'VCX_MAIN',muc_do_ten:'Chưa xác định',loai:'PHU'});
  const s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Công thay thế phụ tùng',loai:'NC',sl:1,tien:400000}]},r);
  assert.equal(s.lines[1].hang_muc,'TPAX/HMTT/XCG/1371');assert.equal(R.isPhuLine(s.lines[1],r.ton_that),true);
  const p=R.pascPlan(s,r);assert.equal(p.complete,true);assert.equal(p.rows.length,2);
  const state={s,loaded:true,ref:new Map(),saved:R.stamp(s)};
  const ctx={RV:()=>R,RVI:{shield:'',ai:'',cam:'',warn:'',save:'',ok:''},esc:String,rvGet:()=>state,openSo:'X',rvBgPhotos:()=>[],LOAI_S:{}};
  vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('  function rvRefHtml('),src.indexOf('  function rvPaint(')),ctx);
  const h=ctx.rvHtml(r),phu=h.slice(h.indexOf('tp-pasc-phusec'));
  assert.match(h,/<span>Hạng mục chính<\/span><em class="tp-ck-n">1<\/em>/);
  assert.match(phu,/<span>Hạng mục phụ<\/span><em class="tp-ck-n">2<\/em>/);
  assert.match(phu,/Công thay thế phụ tùng/);
  assert.match(phu,/data-rv-addphu="TPAX\/HMTT\/XCG\/0584\|[^"]+"[\s\S]*Keo kính[\s\S]*Chưa có dòng báo giá/);
  assert.match(phu,/data-rv-phupick/);
});

test('b188 Làm PASC: hạng mục phụ chọn từ danh mục TPAX (chưa có trong tổn thất) vẫn lập phương án, gắn đối tượng chính, báo cần thêm khi ghi', ()=>{
  const r=rec(),cat=R.phuCatalog([{ma:'TPAX/HMTT/XCG/0584',ten:'Keo kính',loai:'PHU',scope:'car'},{ma:'X1',ten:'Cản trước',loai:'CHINH',scope:'car'},{ma:'M1',ten:'Keo',loai:'PHU',scope:'motorcycle'},{ma:'TPAX/HMTT/XCG/0584',ten:'Keo kính',loai:'PHU',scope:'car'}]);
  assert.deepEqual(cat,[{ma:'TPAX/HMTT/XCG/0584',ten:'Keo kính'}]);
  const o=R.mainObject(r.ton_that);assert.equal(o.lh_nv,'VCX_MAIN');
  const s=R.build({lines:[{ten:'Keo kính lắp kính',loai:'PT',sl:1,tien:150000}]},r);
  Object.assign(s.lines[0],{hang_muc:'TPAX/HMTT/XCG/0584',ten_hm:'Keo kính',so_id_doi_tuong:o.so_id_doi_tuong,lh_nv:o.lh_nv,phu:false,hmp:true,muc_do_ten:'Chưa xác định'});
  const p=R.pascPlan(s,r);
  assert.equal(p.complete,true);assert.equal(p.rows[0].hang_muc,'TPAX/HMTT/XCG/0584');
  assert.match(p.notes.join(' '),/chưa có trong tổn thất TPAX, cần thêm khi ghi/);
  assert.equal(R.sheet(JSON.parse(JSON.stringify(s))).lines[0].hmp,true,'giữ cờ hạng mục phụ danh mục khi lưu nháp');
  assert.match(src,/if\(e\.target\.closest\('\[data-map-cat\]'\)\)\{rvPhuPick\(/);
});
