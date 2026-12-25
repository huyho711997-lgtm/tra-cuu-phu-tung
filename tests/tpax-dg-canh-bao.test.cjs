/* b266: cảnh báo hồ sơ ở màn Hoàn tất duyệt giá. Dữ liệu dựng theo dạng thật của tpax_claims.detail và tờ trình dg:, đã thay tên và số. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const H=require('../tasco-tpax-hsbt.js'),D=require('../tasco-tpax-dg.js');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const html=fs.readFileSync(require.resolve('../mobile.html'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8');
const PAID='<div class="fw-semibold small text-dark mt-1">Thời hạn TT 06/03/2026 · Phải thu 6,000,000 · Đã thu 6,000,000 ngày 26/02/2026 · <span>Đã TT phí</span></div>';
const rec=(o={})=>({bien_xe:'47A-000.01',detail:{
  ho_so:{so_hs:'S',hien_truong:'D',hieu_luc:'08:00 27/02/2026 - 08:00 27/02/2027',ngay_xr:'20/12/2026 10:00',ngay_tb:'20/12/2026 10:14',gia_tri:'252,860,000',mien_thuong_hs:'500,000',khau_tru:'C',thanh_toan_phi:PAID,loai_xe:'Xe chở người không kinh doanh vận tải',...o.ho_so},
  ds_vu_tt:o.vus||[{ngay_xr:'20/12/2026 10:00',pham_vi:'1',ten_lxe:'NGUYỄN VĂN A',gplx_so:'012345678901',gplx_hang:'B',gplx_hieu_luc:'27/06/2023',gplx_het_han:'27/06/2033',dangkiem_hieu_luc:'16/06/2025',dangkiem_het_han:'15/06/2028',...o.vu}],
  lich_su_ton_that:o.ls||[]}});
/* tờ trình: 1 dòng sửa chữa, 1 dòng thay thế; gt = % giảm trừ từng dòng */
const dg=(o={})=>({so_hs:'S',so_id:'1',bt:'2',hang_muc:[
    {hang_muc:'HM1',lh_nv:'VCX_MAIN',so_id_doi_tuong:'9',stt:1,ten_hang_muc:'Cản trước',thay_the_sc:'T',tien_vtu_dx:o.vt??3000000,tien_vtu_duyet:o.vt??3000000,tien_nhan_cong_dx:0,tien_nhan_cong_duyet:0,tien_khac_dx:0,tien_khac_duyet:0},
    {hang_muc:'HM2',lh_nv:'VCX_MAIN',so_id_doi_tuong:'9',stt:2,ten_hang_muc:'Hông xe trái',thay_the_sc:'S',tien_vtu_dx:0,tien_vtu_duyet:0,tien_nhan_cong_dx:1000000,tien_nhan_cong_duyet:1000000,tien_khac_dx:0,tien_khac_duyet:0}],
  bang_gia:{vcx:{}},tinh_toan:{ls_duyet:{},
    ls_duyet_ct:[{hang_muc:'HM1',lh_nv:'VCX_MAIN',so_id_doi_tuong:'9',pt_giam_tru:o.gt||0},{hang_muc:'HM2',lh_nv:'VCX_MAIN',so_id_doi_tuong:'9',pt_giam_tru:o.gt||0}],
    ls_duyet_pt_ad_thue_mien_thuong:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:'9',so_vu:o.vu??1,tien_mien_thuong:o.mt??500000}],
    ls_duyet_ttoan:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:'9',tong_tien_mien_thuong:o.mt??500000,tong_tien_giam_tru:o.gtv||0}]}});
const run=(r,v=dg(),extra={})=>{const lines=D.toRows(v),c=D.caseOf(v),bk=D.breakdown(lines,c,null);return H.dgAlerts({rec:r,lines,bk,c,vuEdit:[],now:Date.UTC(2026,11,25,21,0)/1,...extra});};
const keys=(a,lv)=>a.filter(x=>!lv||x.lv===lv).map(x=>x.k);
const NOW=Date.UTC(2026,11,25,21,0);

test('hồ sơ sạch dưới 3 triệu: không có cảnh báo nghiêm trọng hay lưu ý',()=>{
  const a=run(rec(),dg({vt:1500000}));
  assert.deepEqual(a.filter(x=>x.lv!=='na'),[]);
});
test('1. không hiện trường + thay thế phụ tùng + không giảm trừ: nghiêm trọng; đã giảm trừ thì thôi',()=>{
  const r=rec({ho_so:{hien_truong:'K'}});
  let x=run(r).find(x=>x.k==='ht_gt');assert.equal(x.lv,'bad');assert.match(x.t,/chưa giảm trừ/);assert.match(x.s,/Cản trước/);
  assert.equal(run(r,dg({gt:20})).find(x=>x.k==='ht_gt'),undefined);
  // có hiện trường, hoặc không có hạng mục thay thế: không cảnh báo
  assert.equal(run(rec()).find(x=>x.k==='ht_gt'),undefined);
  const noRepl=dg();noRepl.hang_muc[0].thay_the_sc='S';assert.equal(run(r,noRepl).find(x=>x.k==='ht_gt'),undefined);
  // trường hiện trường trống: không đoán
  assert.equal(run(rec({ho_so:{hien_truong:''}})).find(x=>x.k==='ht_gt'),undefined);
});
test('2. chưa nộp phí: nghiêm trọng, nêu phải thu / đã thu / thời hạn; phí thu sau tổn thất là lưu ý',()=>{
  const r=rec({ho_so:{thanh_toan_phi:'<div>Thời hạn TT 30/12/2026 · Phải thu 4,500,000 · Đã thu 0 · <span>Chưa TT phí</span></div>',hieu_luc:'08:30 23/12/2026 - 08:30 23/12/2027',ngay_xr:'25/12/2026 18:03',ngay_tb:'25/12/2026 18:06'},vu:{ngay_xr:'25/12/2026 18:03'}});
  const x=run(r,dg(),{now:NOW}).find(x=>x.k==='phi');
  assert.equal(x.lv,'bad');assert.equal(x.t,'Chưa nộp phí bảo hiểm');assert.match(x.s,/phải thu 4\.500\.000 đ, đã thu 0 đ/);assert.match(x.s,/30\/12\/2026, còn trong thời hạn/);
  // hai đơn vị đồng bảo hiểm, một đơn vị chưa thu
  const co=rec({ho_so:{thanh_toan_phi:'[Core TASCO] Thời hạn TT 03/02/2026 · Phải thu 1 · Đã thu 1 ngày 01/02/2026 · Đã TT phí [Core OPES] Thời hạn TT 27/01/2026 · Phải thu 2 · Đã thu 0 · Chưa TT phí'}});
  assert.match(run(co).find(x=>x.k==='phi').s,/^Core OPES/);
  // thu phí sau ngày tổn thất
  const late=rec({ho_so:{thanh_toan_phi:'Thời hạn TT 22/12/2026 · Phải thu 8,750,000 · Đã thu 8,750,000 ngày 21/12/2026 · Đã TT phí'}});
  assert.equal(run(late).find(x=>x.k==='phi').lv,'warn');
  // không có / không đọc được: chưa đủ dữ liệu, không đoán
  assert.equal(run(rec({ho_so:{thanh_toan_phi:''}})).find(x=>x.k==='phi').lv,'na');
  assert.equal(run(rec({ho_so:{thanh_toan_phi:'Thời hạn TT 22/12/2026'}})).find(x=>x.k==='phi').lv,'na');
  assert.equal(run(rec()).find(x=>x.k==='phi'),undefined);
});
test('3. khai báo muộn quá 5 ngày mà giảm trừ chưa đủ 10%',()=>{
  const r=rec({ho_so:{ngay_xr:'10/10/2026 19:30',ngay_tb:'17/12/2026 19:39'},vu:{ngay_xr:'10/10/2026 19:30'}});
  const x=run(r).find(x=>x.k==='tb');assert.equal(x.lv,'bad');assert.match(x.t,/muộn 68 ngày/);assert.match(x.s,/Chưa áp giảm trừ/);
  assert.equal(run(r,dg({gt:10})).find(x=>x.k==='tb'),undefined);
  assert.match(run(r,dg({gt:5})).find(x=>x.k==='tb').s,/5%/);
  // đúng 5 ngày: chưa tính là muộn
  const five=rec({ho_so:{ngay_xr:'10/12/2026 08:00',ngay_tb:'15/12/2026 09:00'},vu:{ngay_xr:'10/12/2026 08:00'}});
  assert.equal(run(five).find(x=>x.k==='tb'),undefined);
  assert.equal(run(rec({ho_so:{ngay_tb:''}})).find(x=>x.k==='tb').lv,'na');
});
test('4. tổng duyệt trên 3 triệu mà chỉ khấu trừ 1 vụ; số vụ sửa trên app được tính',()=>{
  const x=run(rec()).find(x=>x.k==='vu');assert.equal(x.lv,'warn');assert.match(x.s,/Tổng duyệt 4\.000\.000 đ/);
  assert.equal(run(rec(),dg({vu:2,mt:1000000})).find(x=>x.k==='vu'),undefined);
  assert.equal(run(rec(),dg({vt:2000000})).find(x=>x.k==='vu'),undefined);   // đúng 3 triệu: không vượt
  const v=dg(),lines=D.toRows(v),c=D.caseOf(v),bk=D.breakdown(lines,c,null);
  assert.equal(H.dgAlerts({rec:rec(),lines,bk,c,vuEdit:[{lh_nv:'VCX_MAIN',sdt:'9',so_vu:2}]}).find(x=>x.k==='vu'),undefined);
  // TPAX có 2 vụ tổn thất nhưng chỉ trừ 1 vụ
  const two=rec({vus:[rec().detail.ds_vu_tt[0],{...rec().detail.ds_vu_tt[0]}]});
  assert.equal(run(two).find(x=>x.k==='vu_n').lv,'bad');
});
test('khấu trừ theo hợp đồng: chưa trừ là nghiêm trọng, trừ thấp hơn mức/vụ là lưu ý',()=>{
  assert.equal(run(rec(),dg({mt:0})).find(x=>x.k==='mt').lv,'bad');
  assert.equal(run(rec(),dg({mt:300000})).find(x=>x.k==='mt').lv,'warn');
  assert.equal(run(rec({ho_so:{khau_tru:'0',mien_thuong_hs:'0'}}),dg({mt:0})).find(x=>x.k==='mt'),undefined);
});
test('suy luận thêm: thời hạn bảo hiểm, bằng lái, đăng kiểm, giá trị xe, giá kho, lịch sử, cảnh báo TPAX',()=>{
  assert.equal(run(rec({ho_so:{hieu_luc:'08:00 27/02/2025 - 08:00 27/02/2026'}})).find(x=>x.k==='hl').lv,'bad');
  const near=run(rec({ho_so:{hieu_luc:'08:30 18/12/2026 - 08:30 18/12/2027'}})).find(x=>x.k==='hl');assert.equal(near.lv,'warn');assert.match(near.t,/2 ngày sau khi bảo hiểm bắt đầu/);
  assert.equal(run(rec({vu:{gplx_het_han:'01/12/2026'}})).find(x=>x.k==='gplx0').lv,'bad');
  assert.equal(run(rec({vu:{gplx_so:''}})).find(x=>x.k==='gplx0').lv,'warn');      // thiếu thông tin: lưu ý, không kết luận
  assert.equal(run(rec({vu:{dangkiem_het_han:'12/12/2026'}})).find(x=>x.k==='dk0').lv,'bad');
  assert.equal(run(rec({vu:{pham_vi:'0',ten_pham_vi:'Ngoài phạm vi'}})).find(x=>x.k==='pv').lv,'bad');
  assert.equal(run(rec({ho_so:{gia_tri:'3,000,000'}})).find(x=>x.k==='stbh').lv,'bad');
  assert.equal(run(rec({ho_so:{gia_tri:'5,000,000'}})).find(x=>x.k==='ttb').lv,'warn');
  assert.equal(run(rec({ho_so:{gia_tri:'0'}})).find(x=>x.k==='stbh'||x.k==='ttb'),undefined);
  assert.match(run(rec(),dg(),{wh:[{name:'Cản trước',over:400000}]}).find(x=>x.k==='wh').s,/400\.000 đ: Cản trước/);
  assert.equal(run(rec({ls:[{so_hs:'X1'}]})).find(x=>x.k==='ls').lv,'warn');
  assert.equal(run(rec({ho_so:{canh_bao_nd:'Xe từng bị từ chối'}})).find(x=>x.k==='cb').lv,'warn');
});
test('thứ tự: nghiêm trọng trước lưu ý, chưa đủ dữ liệu sau cùng; không có detail thì chỉ báo chưa có dữ liệu',()=>{
  const a=run(rec({ho_so:{hien_truong:'K',ngay_tb:'',thanh_toan_phi:'Chưa TT phí'}}));
  const lv=a.map(x=>x.lv);assert.deepEqual(lv,[...lv].sort((x,y)=>({bad:0,warn:1,na:2})[x]-({bad:0,warn:1,na:2})[y]));
  assert.deepEqual(keys(H.dgAlerts({rec:{}})),['none']);
});
test('giao diện: khối Cảnh báo hồ sơ nằm đầu màn Hoàn tất, chỉ hiển thị, không đụng nút Lưu & duyệt',()=>{
  const i=src.indexOf('function dgAlertsHtml'),body=src.slice(i,src.indexOf('/* b137:',i));
  assert.ok(i>0);assert.match(body,/Cảnh báo hồ sơ/);assert.match(body,/nghiêm trọng/);assert.match(body,/lưu ý/);assert.match(body,/không chặn duyệt/);
  assert.doesNotMatch(body,/dgJob|disabled|st\.lines\[|D\.set|D\.apply/);
  const f=src.slice(src.indexOf('function dgDone'),i);assert.ok(f.indexOf("'+\n      alertsHtml+")>0&&f.indexOf('alertsHtml+')<f.indexOf('Giấy tờ chưa ổn'));
  assert.match(css,/\.tp-dg-falert li\.is-bad\{/);assert.match(css,/html\.dark \.tp-dg-falert/);
  {const v=(html.match(/tasco-tpax-hsbt\.js\?v=[^"']+/)||[])[0];assert.ok(v);assert.ok(sw.includes(v),'sw.js cùng phiên bản hsbt với mobile.html');}
});
test('giao diện: dựng khối cảnh báo từ dữ liệu thật, thoát ký tự, hồ sơ sạch thì báo không thấy rủi ro',()=>{
  const vm=require('node:vm'),i=src.indexOf('  /* b266: cảnh báo hồ sơ'),code=src.slice(i,src.indexOf('  /* b137:',i));
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const ctx=vm.createContext({root:{TascoTpaxHsbt:H},DG:()=>D,svg:p=>'<svg>'+p+'</svg>',esc,DGI:{ok:'<svg ok/>',warn:'<svg warn/>',shield:'<svg shield/>'},dgWhStat:()=>()=>null,Date});
  vm.runInContext(code,ctx);
  const v=dg(),lines=D.toRows(v),c=D.caseOf(v),bk=D.breakdown(lines,c,null),st={lines,c,vuEdit:[]};
  const r=rec({ho_so:{hien_truong:'K',thanh_toan_phi:'Thời hạn TT 30/12/2026 · Phải thu 1 · Đã thu 0 · Chưa TT phí',canh_bao_nd:'<b>x</b>'}});
  const out=ctx.dgAlertsHtml('S',r,st,bk);
  assert.match(out,/tp-dg-falert is-bad/);assert.match(out,/2 nghiêm trọng/);assert.match(out,/lưu ý/);assert.match(out,/Chưa nộp phí bảo hiểm/);assert.doesNotMatch(out,/<b>x<\/b>/);
  assert.match(ctx.dgAlertsHtml('S',rec(),{lines:D.toRows(dg({vt:1500000})),c,vuEdit:[]},D.breakdown(D.toRows(dg({vt:1500000})),c,null)),/is-neutral[\s\S]*Không thấy rủi ro/);
  ctx.root={};assert.equal(ctx.dgAlertsHtml('S',r,st,bk),'');
});
