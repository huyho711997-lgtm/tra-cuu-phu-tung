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
  Object.assign(ctx,{rvStage:()=>({k:'open',t:''}),rvLocked:()=>false});vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('  function rvRefHtml('),src.indexOf('  function rvPaint(')),ctx);
  return {h:ctx.rvHtml(rec()),ctx,state};
}

test('b161 Làm PASC: mỗi dòng là một thẻ bấm được, không còn ô nhập nhỏ trong danh sách', ()=>{
  const s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Gương phải',loai:'PT',sl:1,tien:900000}]},rec());
  s.lines[0].duyet=1800000;s.lines[0].rate=10;
  const {h}=render(s);
  assert.equal((h.match(/<li class="tp-dg-c tp-pasc-c/g)||[]).length,2);
  assert.equal((h.match(/data-rv-edit="/g)||[]).length,2);
  assert.doesNotMatch(h,/data-rv-duyet|data-rv-rate|tp-pasc-money/);
  assert.match(h,/<b>1\.800\.000<\/b><small class="tp-dg-dx">2\.000\.000<\/small><small>giảm 10% riêng<\/small>/);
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

test('b190 Làm PASC: bỏ "Gộp vào hạng mục" (TPAX không có); dòng AI chỉ khớp một phần phải chọn lại hạng mục', ()=>{
  const r=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Ốp cản trước',loai:'PT',sl:1,tien:300000}]},r);
  assert.equal(s.lines[1].phu,true,'AI chỉ khớp một phần tên');
  const p=R.pascPlan(s,r);
  assert.equal(p.complete,false);assert.match(p.issues.join(' '),/Ốp cản trước: chỉ khớp một phần với "Cản trước", chọn lại hạng mục TPAX/);
  assert.equal(p.rows[0].cost.PT.gara,2000000,'không cộng dòng khớp một phần vào Cản trước');
  const {h}=render(s);
  assert.match(h,/tp-pasc-c is-warn[^]*Kiểm tra hạng mục<\/span><span class="tp-dg-severity">gần giống Cản trước/);
  assert.doesNotMatch(src,/data-ephu-sw|data-ephu-v|pe-pick-phu|data-map-as|Gộp vào hạng mục/);
  assert.match(src,/const h=found\[0\],wasMapped=!!l\.hang_muc;l\.hmp=false;l\.phu=false;/,'chọn hạng mục là hết cảnh báo khớp một phần');
});

test('b189 Làm PASC: hạng mục phụ (loại PHU của TPAX) nằm chung một danh sách, có thẻ nhỏ; mục phụ trên TPAX chưa có giá ở cuối danh sách', ()=>{
  const r=rec();const sdt=r.ton_that[0].so_id_doi_tuong;
  r.ton_that.push({ten:'Công thay thế phụ tùng',hang_muc:'TPAX/HMTT/XCG/1371',so_id_doi_tuong:sdt,lh_nv:'VCX_MAIN',muc_do_ten:'Chưa xác định',loai:'PHU'});
  r.ton_that.push({ten:'Keo kính',hang_muc:'TPAX/HMTT/XCG/0584',so_id_doi_tuong:sdt,lh_nv:'VCX_MAIN',muc_do_ten:'Chưa xác định',loai:'PHU'});
  const s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Công thay thế phụ tùng',loai:'NC',sl:1,tien:400000}]},r);
  assert.equal(s.lines[1].hang_muc,'TPAX/HMTT/XCG/1371');assert.equal(R.isPhuLine(s.lines[1],r.ton_that),true);
  const p=R.pascPlan(s,r);assert.equal(p.complete,true);assert.equal(p.rows.length,2);
  const state={s,loaded:true,ref:new Map(),saved:R.stamp(s)};
  const ctx={RV:()=>R,RVI:{shield:'',ai:'',cam:'',warn:'',save:'',ok:''},esc:String,rvGet:()=>state,openSo:'X',rvBgPhotos:()=>[],LOAI_S:{}};
  Object.assign(ctx,{rvStage:()=>({k:'open',t:''}),rvLocked:()=>false});vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('  function rvRefHtml('),src.indexOf('  function rvPaint(')),ctx);
  const h=ctx.rvHtml(r);
  assert.doesNotMatch(h,/tp-pasc-phusec|<span>Hạng mục phụ<\/span><em|<span>Hạng mục chính<\/span>|data-rv-phupick/);
  assert.equal((h.match(/<ol class="tp-dg-ls">/g)||[]).length,1);
  assert.equal((h.match(/data-rv-add[ >]/g)||[]).length,1,'một nút thêm dòng chung');
  assert.match(h,/<b>Công thay thế phụ tùng<\/b><span class="tp-dg-meta">[^]*?tp-pasc-hmptag">Hạng mục phụ<\/span>/);
  const ol=h.slice(h.indexOf('<ol class="tp-dg-ls">'),h.indexOf('</ol>'));
  assert.ok(ol.indexOf('Cản trước')<ol.indexOf('Công thay thế phụ tùng')&&ol.indexOf('Công thay thế phụ tùng')<ol.indexOf('Keo kính'),'giữ thứ tự báo giá, mục chưa có giá ở cuối');
  assert.match(ol,/data-rv-addphu="TPAX\/HMTT\/XCG\/0584\|[^"]+"[\s\S]*Keo kính[\s\S]*Có trên TPAX, chưa có dòng báo giá/);
  assert.match(src,/data-map-cat>[^\n]*?Hạng mục phụ trong danh mục TPAX…<\/button>/,'vẫn chọn được mục phụ trong danh mục từ bảng sửa dòng');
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

test('b189 Làm PASC: giảm giá chung hoặc theo Phụ tùng / Nhân công / Sơn; % riêng của dòng ưu tiên; cập nhật tổng ngay khi gõ', ()=>{
  const r=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:1000000},{ten:'Sơn cản trước',loai:'SON',sl:1,tien:500000},{ten:'Công gò cản',loai:'NC',sl:1,tien:200000}]},r);
  s.gg=10;
  assert.equal(R.pascRate(s,s.lines[0]),10);assert.equal(R.pascRate(s,s.lines[1]),10);
  s.ggBy={SON:20};
  assert.equal(R.pascRate(s,s.lines[0]),10,'Phụ tùng để trống theo chung');
  assert.equal(R.pascRate(s,s.lines[1]),20,'Sơn theo mức riêng của loại');
  s.lines[2].rate=0;assert.equal(R.pascRate(s,s.lines[2]),0,'% riêng của dòng ưu tiên');
  const saved=R.sheet(JSON.parse(JSON.stringify(s)));assert.deepEqual(saved.ggBy,{SON:20});
  assert.notEqual(R.stamp(s),R.stamp({...s,ggBy:{}}),'đổi giảm theo loại là thay đổi cần lưu');
  const {h}=render(s);
  for(const k of ['data-rv-gg ','data-rv-ggk="PT"','data-rv-ggk="NC"','data-rv-ggk="SON"'])assert.ok(h.includes(k),k);
  assert.match(h,/>Chung<\/span>[^]*<b>Phụ tùng<\/b>[^]*<b>Nhân công<\/b>[^]*<b>Sơn<\/b>/);
  assert.match(h,/data-gg-sub="PT">Chung 10%\n1 dòng<\/small>/);
  assert.match(h,/data-gg-amt="SON">− 100\.000<\/span><small data-gg-sub="SON">Riêng 20%\n1 dòng</);
  assert.match(h,/data-gg-tot>− 200\.000 đ</,'tổng giảm: PT 100.000 + Sơn 100.000 + NC 0 (dòng có % riêng 0)');
  assert.match(h,/data-rv-ggk="PT" [^>]*value="" placeholder="–"/,'ô loại để trống thì không hiện số mờ dễ nhầm');
  assert.match(src,/el\.addEventListener\('input',e=>\{if\(typeof rvFormatInput==='function'\)rvFormatInput\(e\);if\(typeof rvGgLive==='function'\)rvGgLive\(e\);\}\);/);
  assert.match(src,/\['\.tp-pasc-hero','\.tp-pasc-list \.tp-dg-listhead','\.tp-pasc-list \.tp-dg-ls','\[data-pt="a"\]','\[data-pt="b"\]','\.tp-dg-notices'\]\.forEach/);
  assert.match(src,/querySelectorAll\('\[data-gg-amt\],\[data-gg-sub\],\[data-gg-tot\]'\)/,'cập nhật tiền giảm từng loại khi gõ, giữ nguyên ô đang nhập');
});

test('b189 bảng Chỉnh dòng báo giá gọn: không còn khối đánh số, hai nút đáy bằng nhau', ()=>{
  assert.doesNotMatch(src,/section\('0[123]'/);
  assert.match(src,/class="pe-card pe-money"/);
  assert.match(css,/\.tp-pasc-editor \.pe-footer\{grid-template-columns:1fr 1fr\}/);
});

test('b191 Làm PASC: dòng không chọn % riêng thì theo loại rồi theo chung; bản nháp cũ lưu 0 cho mọi dòng được hiểu là theo chung', ()=>{
  const r=rec();
  const old={at:'x',src:'AI',gg:10,ggBy:{},lines:[{id:'a',ten_bg:'Sơn cản trên phía trước',loai:'SON',sl:3.6,don_gia:250000,tien:900000,duyet:900000,rate:0,hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:r.ton_that[0].so_id_doi_tuong,lh_nv:'VCX_MAIN'},
    {id:'b',ten_bg:'Gò móp',loai:'NC',sl:1,tien:800000,duyet:800000,rate:0,rateOwn:true,hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:r.ton_that[0].so_id_doi_tuong,lh_nv:'VCX_MAIN'},
    {id:'c',ten_bg:'Cản trước',loai:'PT',sl:1,tien:1000000,duyet:1000000,rate:5,hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:r.ton_that[0].so_id_doi_tuong,lh_nv:'VCX_MAIN'}]};
  const s=R.sheet(JSON.parse(JSON.stringify(old)));
  assert.equal(s.lines[0].rate,null,'0 không có cờ = theo chung');assert.equal(R.pascRate(s,s.lines[0]),10);
  assert.equal(R.pascAfter(s,s.lines[0]),810000);
  assert.equal(s.lines[1].rate,0,'0 người dùng chủ động chọn vẫn giữ');assert.equal(R.pascRate(s,s.lines[1]),0);
  assert.equal(s.lines[2].rate,5);
  s.ggBy={SON:15};assert.equal(R.pascRate(s,s.lines[0]),15,'theo loại trước theo chung');
  const {h}=render(s);
  assert.match(h,/data-gg-sub="NC">Chung 10%\n1 dòng, 1 riêng<\/small>/);
  assert.match(h,/giảm 0% riêng/);
  assert.match(src,/if\(k==='rate'&&!v\.trim\(\)\)\{l\.rate=null;l\.rateOwn=false;\}/,'xoá ô Giảm % = theo chung, không phải lỗi');
  assert.match(src,/data-quick="">Theo chung<\/button>/);
});

test('b192 Làm PASC: khối Giảm giá nằm trong thẻ tổng cuối danh sách, giữa Tổng đề xuất và Sau giảm', ()=>{
  const r=rec();const s=R.sheet({at:'x',src:'AI',gg:10,lines:[{id:'a',ten_bg:'Cản trước',loai:'PT',sl:1,tien:1000000,duyet:1000000,hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:r.ton_that[0].so_id_doi_tuong,lh_nv:'VCX_MAIN'}]});
  const {h}=render(s);
  const tools=h.slice(h.indexOf('tp-pasc-tools'),h.indexOf('tp-pasc-list'));
  assert.doesNotMatch(tools,/data-rv-gg/,'không còn ở khối Báo giá gara');
  const sum=h.slice(h.indexOf('class="tp-pasc-sum"'));
  const iDx=sum.indexOf('Tổng đề xuất'),iGg=sum.indexOf('data-rv-gg'),iNet=sum.indexOf('Sau giảm (tạm tính)');
  assert.ok(iDx>0&&iGg>iDx&&iNet>iGg,'thứ tự: Tổng đề xuất, Giảm giá, Sau giảm');
  assert.ok(h.indexOf('class="tp-pasc-sum"')>h.indexOf('data-rv-add'),'nằm dưới nút Thêm dòng');
  assert.doesNotMatch(h,/Giảm giá theo hạng mục/,'không lặp dòng giảm giá');
  assert.match(sum,/data-gg-tot>− 100\.000 đ/);
});

test('b193: tổng cuối danh sách đúng từng dòng ngay cả khi cùng hạng mục có % riêng khác nhau',()=>{
  const r=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:1000000},{ten:'Cản trước',loai:'PT',sl:1,tien:1000000}]},r);
  Object.assign(s.lines[0],{duyet:500000,rate:20,rateOwn:true});
  Object.assign(s.lines[1],{duyet:1000000,rate:0,rateOwn:true});
  const draft=R.pascDraftTotals(s),native=R.pascPlan(s,r);
  assert.deepEqual([draft.proposal,draft.discount,draft.net],[1500000,100000,1400000]);
  assert.deepEqual([native.total.proposal,native.total.discount,native.total.net],[1500000,100050,1399950],'TPAX giảm trên tiền đề xuất của cả hạng mục');
  const {h}=render(s),sum=h.slice(h.indexOf('class="tp-pasc-sum"'));
  assert.match(sum,/Tổng đề xuất[^]*<dd>1\.500\.000<\/dd>/);
  assert.match(sum,/data-gg-tot>− 100\.000 đ/);
  assert.match(sum,/Sau giảm \(tạm tính\)<\/dt><dd>1\.400\.000 đ/);
  assert.match(h,/Sau giảm<\/dt><dd>1\.400\.000<\/dd>/);
  assert.doesNotMatch(h,/1\.350\.000/);
  assert.match(R.pascPush(native,null).issues.join(' '),/TPAX chỉ nhận % nguyên/,'mức giảm lẻ thì không cho đẩy');
});

test('b193: tổng từng dòng khớp mức chung, mức loại, 0% riêng, làm tròn và dữ liệu chưa đủ',()=>{
  const r=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:101},{ten:'Cản trước',loai:'NC',sl:1,tien:201},{ten:'Cản trước',loai:'SON',sl:1,tien:301}]},r);
  s.gg=10;s.ggBy={NC:20};s.lines[2].rate=0;s.lines[2].rateOwn=true;
  const reopened=R.sheet(JSON.parse(JSON.stringify(s)));
  assert.equal(reopened.lines[0].rate,null);assert.equal(reopened.lines[2].rate,0);
  const t=R.pascDraftTotals(reopened);
  assert.deepEqual([t.by.PT.cut,t.by.NC.cut,t.by.SON.cut,t.proposal,t.discount,t.net],[10,40,0,603,50,553]);
  reopened.lines[1].duyet=400;
  const invalid=R.pascDraftTotals(reopened);
  assert.equal(invalid.discount,null);assert.equal(invalid.net,null);assert.equal(invalid.by.NC.cut,null);
  const {h}=render(reopened);
  assert.match(h,/data-gg-tot>Chưa tính/);assert.match(h,/data-gg-amt="NC">Chưa tính/);
});

test('b195 bảng sửa dòng: ô số căn giữa, lề hai bên bằng nhau, nút xóa không đẩy số sát mép, ô Giảm không còn % trong ô', ()=>{
  assert.match(src,/field\('rate','Giảm \(%\)','decimal',''\)/);
  assert.match(src,/<div class="pe-input pe-num">/);
  assert.match(css,/\.pe-input\.pe-num input\{text-align:center;padding-inline:30px\}/);
  assert.match(css,/\.pe-input\.pe-num \.pe-clear\{position:absolute;right:0/);
});

test('b196 Làm PASC: Lưu nháp / Xem trước TPAX nằm ở thanh đáy cố định như Duyệt giá, bấm được từ thanh đáy', ()=>{
  assert.match(src,/<footer class="tp-dg-dock-slot tp-pasc-dock-slot" data-rv-dock hidden><\/footer>/);
  assert.match(src,/dock\.replaceChildren\(\.\.\.\(act\?\[act\]:\[\]\)\);dock\.hidden=dvTab!=='pasc'\|\|!act;/);
  assert.match(src,/rvd\.hidden=k!=='pasc'\|\|!rvd\.firstElementChild/);
  assert.match(src,/!e\.target\.closest\('\[data-rv-dock\]'\)/,'nút trong thanh đáy vẫn vào rvHandle');
  assert.match(css,/\.tp-pasc-dock-slot \.tp-pasc-act\{position:static;margin:0;padding:0;border:0/);
});

test('b197 bảng sửa dòng: danh sách chọn Hạng mục TPAX kiểu thẻ, có kính lúp, mức độ, dấu tích hạng mục đang chọn, báo khi không thấy', ()=>{
  assert.match(src,/<div class="tp-pasc-choices pe-hm" hidden>/);
  assert.match(src,/class="pe-hm-search"/);
  assert.match(src,/data-map-empty hidden>Không thấy hạng mục khớp/);
  assert.match(src,/b\.classList\.toggle\('is-on',yes\);b\.setAttribute\('aria-pressed',String\(yes\)\)/);
  assert.match(css,/\.pe-hm \.pe-pick-main\.is-on \.pe-hm-ok\{/);
  assert.match(css,/\.pe-hm-search input\.tp-in\{[^}]*font-size:16px/,'ô tìm 16px để iPhone không phóng to');
});

test('b199 bảng sửa dòng: bàn phím mở thì ẩn Xóa/Lưu và chừa vùng trạng thái; chọn hạng mục là màn riêng, không tự bật bàn phím', ()=>{
  assert.match(css,/\.tp-pasc-editor\.is-keyboard \.pe-footer \.dt-btn\{display:none\}/);
  assert.match(css,/\.tp-pasc-editor\.is-keyboard \.dr-sheet-h\{padding-top:max\(8px,env\(safe-area-inset-top,0px\)\)/);
  assert.match(css,/\.tp-pasc-editor\.is-picking \.pe-footer\{display:none\}/);
  assert.match(src,/if\(e\.target\.closest\('\[data-map\]'\)\)return setPicking\(true\);/);
  assert.match(src,/if\(e\.target\.closest\('\[data-map-back\]'\)\)return setPicking\(false\);/);
  assert.doesNotMatch(src,/box\.querySelector\('input'\)\.focus\(\)/);
});

test('b200 Xem trước phương án: thẻ đầu có biển số không dấu thừa, mỗi loại tiền ghi số sau giảm thật, báo rõ chưa ghi TPAX', ()=>{
  assert.match(src,/\(i\.bien\?'<span class="pv-plate">'\+esc\(i\.bien\)\+'<\/span>':''\)/);
  assert.doesNotMatch(src,/esc\(i\.bien\+' · '\+so\)/,'không còn dấu · thừa khi thiếu biển số');
  assert.match(src,/<span class="pv-cost-v">'\+R\.fmt\(c\.proposal-c\.discount\)/,'số bên phải là sau giảm, không phải đề xuất');
  assert.match(css,/\.tp-pasc-pv \.tp-pasc-preview\{display:grid;gap:10px;text-align:left\}/);
  assert.match(css,/\.tp-pasc-tools \.tp-pasc-src-btns\{margin-left:auto/);
});

test('b201 đẩy phương án lên TPAX: gói lệnh đúng, chặn khi chưa đủ điều kiện', ()=>{
  const r=rec(),k=r.ton_that[0],dt=String(k.so_id_doi_tuong),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Cản trước',loai:'SON',sl:3.6,tien:900000}]},r);s.gg=10;
  s.lines.push({...s.lines[1],id:'z',ten_bg:'Công tháo lắp',loai:'NC',tien:400000,duyet:400000,hang_muc:'TPAX/HMTT/XCG/1371',ten_hm:'Công thay thế phụ tùng',hmp:true});
  const zero={gara:0,dx:0,rate:0,tran:0},row=(hm,ten,o)=>({hang_muc:hm,ten,PT:zero,NC:zero,SON:zero,...o});
  const g={gara:'GR1',bt_gara:'1',so_id_doi_tuong:dt,ten:'Gara A',closed:false,pasc:0,sig:'x',rows:[row(k.hang_muc,'Cản trước'),row('H9','Đèn pha')]};
  const snap={ma_trang_thai:'TPAX/TTHS/05',trang_thai:'Đã giám định chi tiết',garas:[g]},plan=R.pascPlan(s,r),go=(x,key)=>R.pascPush(plan,{...snap,...x},key);
  const p=go({});assert.deepEqual(p.issues,[]);assert.equal(p.ok,true);assert.equal(p.proposal,3300000);
  assert.deepEqual(p.rows,[{hang_muc:k.hang_muc,ten:'Cản trước',phu:false,so_luong:1,PT:{gara:2000000,dx:2000000,rate:10},SON:{gara:900000,dx:900000,rate:10}},{hang_muc:'TPAX/HMTT/XCG/1371',ten:'Công thay thế phụ tùng',phu:true,so_luong:null,NC:{gara:400000,dx:400000,rate:10}}]);
  assert.match(p.notes.join(' '),/chưa có báo giá: Đèn pha[^]*Sẽ thêm hạng mục phụ vào TPAX: Công thay thế phụ tùng/);
  assert.equal(R.pascPush(plan,null).ok,false,'chưa đọc TPAX thì chưa cho ghi');
  assert.match(go({ma_trang_thai:'TPAX/TTHS/04'}).issues.join(),/Đã giám định chi tiết/);
  assert.match(go({garas:[]}).issues.join(),/chưa có gara/);
  assert.match(go({garas:[{...g,closed:true,pasc:1}]}).issues.join(),/đã kết thúc trên TPAX, đã có phương án/);
  const two={garas:[g,{...g,gara:'GR2',ten:'Gara B'}]};assert.match(go(two).issues.join(),/hãy chọn một gara/);assert.equal(go(two,'GR2|1|'+dt).gara.ten,'Gara B');
  assert.match(go({garas:[{...g,rows:[g.rows[0],row('H9','Đèn pha',{PT:{gara:5,dx:5,rate:0}})]}]}).issues.join(),/không có trong bản nháp: Đèn pha/);
  assert.match(go({garas:[{...g,rows:[row(k.hang_muc,'Cản trước',{PT:{gara:1,dx:1,rate:0}})]}]}).notes.join(),/sẽ ghi đè: Cản trước/);
  assert.match(go({garas:[{...g,rows:[]}]}).issues.join(),/không có trong bảng báo giá TPAX/);
  const cl=go({garas:[{...g,closed:true,pasc:1,rows:[row(k.hang_muc,'Cản trước',{PT:{gara:2000000,dx:2000000,rate:10}}),row('H9','Đèn pha')]}]});
  assert.equal(cl.stale,2);assert.match(cl.notes.join(' '),/Chưa lên TPAX: Cản trước \(app 2\.900\.000 · TPAX 2\.000\.000\), Công thay thế phụ tùng \(app 400\.000 · TPAX 0\)/);assert.doesNotMatch(cl.notes.join(' '),/sẽ ghi đè/);
  assert.match(src,/push\.stale\?dock\(IC\.plan,[^)]*'data-pv-load'/,'giá TPAX cũ thì Đọc lại là nút chính');
  assert.match(src,/data-pv-yes\]'\)\)return pvSave\(so,v\.ask==='finish'\)/,'phải xác nhận rồi mới ghi');
  const mig=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261224130000_tpax_jobs_kind_pasc.sql'),'utf8');for(const x of ['pasc_load','pasc_save','contract_pdf','dg_save'])assert.ok(mig.includes("'"+x+"'"));
});

test('b202 bảng sửa dòng: có ảnh giám định theo hạng mục đang ghép, tự cập nhật khi ảnh về', ()=>{
  assert.match(src,/pe-money"><div class="pe-photos" data-pe-photos><\/div>/,'ảnh nằm ngay trên phần nhập giá');
  assert.match(src,/mine=l\.hang_muc\?tt\.filter\(x=>x\.ma_file===l\.hang_muc\):\[\]/);
  assert.match(src,/phOpen\(po\.dataset\.phOpen,phCtx\(po\),\{info:phInfo\}\)/);
  assert.match(src,/function phPaint\(\)\{document\.querySelector\('\.tp-pasc-editor'\)\?\._photos\?\.\(\);/);
  assert.match(src,/if\(Math\.abs\(dx\)>Math\.abs\(dy\)&&sideways\(e\.target,dx\)\)return;/,'vuốt ngang dải ảnh không bị chặn');
});
