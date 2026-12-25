const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const D=require('../tasco-tpax-dg.js');

const SDT='20261223023719';
const hm=(stt,code,ten,pa,dx,duyet,extra)=>Object.assign({stt,hang_muc:code,ten_hang_muc:ten,lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,thay_the_sc:pa,muc_do_ten:'Vỡ',
  tien_vtu_dx:dx[0],tien_nhan_cong_dx:dx[1],tien_khac_dx:dx[2],tien_vtu_duyet:duyet[0],tien_nhan_cong_duyet:duyet[1],tien_khac_duyet:duyet[2],tien_giam_gia:0,tien_gd:dx[0]+dx[1]+dx[2]},extra||{});
const V=over=>Object.assign({at:'2026-12-22T08:00:00Z',so_hs:'TPAX/XCG-01/2026/0007884',so_id:'777',bt:'3',ten_nguoi_trinh:'Nguyễn A',
  hang_muc:[
    hm(1,'TPAX/HMTT/XCG/0497','Cản trước','T',[1000000,200000,300000],[1000000,200000,300000]),
    hm(2,'TPAX/HMTT/XCG/0101','Đèn pha trái','T',[2000000,100000,0],[2000000,100000,0]),
    hm(3,'TPAX/HMTT/XCG/0027','Ca lăng','S',[0,150000,250000],[0,150000,250000])],
  bang_gia:{vcx:{pt_giam_gia_vtu:10,pt_giam_gia_nhan_cong:0,pt_giam_gia_khac:0,pt_khau_hao:0}},
  tinh_toan:{ls_duyet:{ngay_duyet:null},ls_duyet_ct:[{hang_muc:'TPAX/HMTT/XCG/0101',lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,tl_giam_gia_vtu:5,pt_khau_hao:20}],
    ls_duyet_pt_ad_thue_mien_thuong:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,so_vu:1,tien_mien_thuong:500000}],ls_duyet_ttoan:[]},
  noi_sua:[{hang_muc:'TPAX/HMTT/XCG/0101',lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,chinh_hang:'C'}]},over||{});

test('đọc tờ trình: dòng, tỷ lệ riêng thắng tỷ lệ chung, khấu hao, nơi sửa',()=>{
  const r=D.toRows(V());
  assert.equal(r.length,3);
  assert.equal(r[0].id,'TPAX/HMTT/XCG/0497|VCX_MAIN|'+SDT+'#0');
  assert.equal(r[0].dk.vt,0.1);              // tỷ lệ chung bảng tính
  assert.equal(r[1].dk.vt,0.05);             // tỷ lệ riêng của dòng
  assert.equal(r[1].kh,0.2);
  assert.equal(r[1].noiSua,'C');
  const c=D.caseOf(V());
  assert.equal(c.approved,false);assert.equal(c.vu[0].so_vu,1);assert.equal(c.nguoi_trinh,'Nguyễn A');
  assert.equal(D.caseOf(V({tinh_toan:{ls_duyet:{ngay_duyet:'22/12/2026'}}})).approved,true);
});

test('công thức: giảm giá cột, giảm giá dòng, khấu hao chỉ Thay thế, còn lại không trừ khấu hao',()=>{
  const [a,b,c]=D.toRows(V());
  assert.equal(D.discount(a),100000);                  // 1.000.000 × 10%
  assert.equal(D.khAmt(a),0);                          // kh 0
  assert.equal(D.discount(b),100000);                  // 2.000.000 × 5%
  assert.equal(D.khAmt(b),Math.round((2000000-100000)*0.2));
  assert.equal(D.remain(b),2100000-100000);
  D.togglePa(b);assert.equal(b.pa,'S');assert.equal(D.khAmt(b),0);assert.equal(b.paEdit,true);
  assert.equal(D.discount(c),0);
});

test('giới hạn: không vượt đề xuất, cắt ở cột đang gõ trước',()=>{
  const [a]=D.toRows(V());
  D.setAmount(a,'nc','100.000');                       // ô nhập kiểu vi-VN
  assert.equal(a.a.nc,100000);
  const cut=D.setAmount(a,'vt','1.200.000');           // vượt 100.000
  assert.equal(cut,100000);assert.equal(a.a.vt,1100000);
  assert.equal(D.sum(a.a),D.sum(a.p));
});

test('giảm nhanh bật/tắt, giảm gõ tay = tỷ lệ đều, reset dòng',()=>{
  const [a]=D.toRows(V());
  assert.equal(D.quick(a,10),true);
  assert.equal(D.discount(a),150000);assert.equal(D.quickOn(a),10);
  assert.equal(D.quick(a,10),false);                   // bấm lại thì bỏ
  assert.equal(D.discount(a),100000);
  D.setDiscount(a,'300.000');
  assert.equal(a.dkOff,true);assert.equal(D.discount(a),300000);
  assert.deepEqual(D.rates(a),{vt:0.2,nc:0.2,son:0.2});
  D.setColRate(a,'vt','12,5');assert.equal(a.dkOff,false);assert.equal(a.dk.vt,0.125);
  D.resetLine(a);assert.equal(D.discount(a),100000);assert.equal(D.changed(a),false);
});

test('giảm giá TPAX khác số tính theo tỷ lệ thì giữ đúng số TPAX',()=>{
  const v=V();v.hang_muc[0].tien_giam_gia=123456;
  const [a]=D.toRows(v);
  assert.equal(a.dkOff,true);assert.equal(D.discount(a),123456);assert.equal(D.changed(a),false);
});

test('tổng: tổng duyệt trước giảm, dòng trả lại không tính, chênh lệch',()=>{
  const r=D.toRows(V());
  D.setAmount(r[0],'vt',800000);
  r[2].returned=true;
  const t=D.totals(r);
  assert.equal(t.dx,1500000+2100000+400000);
  assert.equal(t.duyet,1300000+2100000);
  assert.equal(t.giam,80000+100000);
  assert.equal(t.sau,t.duyet-t.giam);
  assert.equal(t.chenh,t.duyet-t.dx);assert.equal(t.ret,1);
});

test('Hoàn tất: chỉ gửi dòng đã duyệt và có đổi, % làm tròn 1 chữ số, số vụ',()=>{
  const r=D.toRows(V());
  D.setAmount(r[0],'vt',800000);r[0].ok=true;
  D.setColRate(r[1],'vt','7.25');                       // đổi % nhưng chưa duyệt -> không gửi
  r[2].ok=true;                                         // duyệt nhưng không đổi -> không gửi
  D.togglePa(r[2]);D.togglePa(r[2]);
  const p=D.savePlan(r,[{lh_nv:'VCX_MAIN',sdt:SDT,so_vu:2}]);
  assert.equal(p.lines.length,1);
  assert.deepEqual(p.lines[0].a,{vt:800000,nc:200000,son:300000});
  assert.equal(p.lines[0].tl,undefined);               // % không đổi thì không gửi tl
  assert.deepEqual(p.soVu,[{lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,so_vu:2}]);
  r[1].ok=true;
  const p2=D.savePlan(r,[]);
  const l=p2.lines.find(x=>x.name==='Đèn pha trái');
  assert.equal(l.tl.vt,7.3);
  assert.equal(D.diffRows(r).length,2);
});

test('bản làm dở: áp lại, phát hiện TPAX đã đổi',()=>{
  const r=D.toRows(V());D.setAmount(r[0],'vt',900000);r[0].ok=true;
  const w=D.workOf(r);
  const again=D.toRows(V());assert.deepEqual(D.applyWork(again,w),[]);
  again.forEach(D.useWork);assert.equal(again[0].a.vt,900000);assert.equal(again[0].ok,true);
  const v2=V();v2.hang_muc[0].tien_vtu_duyet=950000;
  const moved=D.toRows(v2);const conf=D.applyWork(moved,w);
  assert.equal(conf.length,1);assert.equal(conf[0].name,'Cản trước');
});

test('kho giá: trung vị bỏ giá lệch >50% khi đủ 3 mẫu, giá cũ, áp V.tư không vượt đề xuất',()=>{
  const now='2026-12-22T00:00:00Z';
  const s=D.warehouseStats([{gia_duyet:1000000,ngay_bao_gia:'2026-12-01'},{gia_duyet:1100000,ngay_bao_gia:'2026-11-01'},{gia_duyet:5000000,ngay_bao_gia:'2026-10-01'}],now);
  assert.equal(s.median,1050000);assert.equal(s.latest,1000000);assert.equal(s.old,false);assert.equal(s.n,3);
  assert.equal(D.warehouseStats([{gia_duyet:900000,ngay_bao_gia:'2026-01-01'}],now).old,true);
  assert.equal(D.warehouseStats([],now),null);
  const [a]=D.toRows(V());
  assert.equal(D.applyWarehouse(a,5000000),1000000);   // đề xuất 1.500.000 − (200.000+300.000)
  assert.equal(D.khFilter('C'),'Chính hãng');
});

test('cảnh báo phương án và tin Zalo',()=>{
  const r=D.toRows(V());
  D.togglePa(r[1]);assert.match(D.methodWarning(r[1]),/Sửa chữa nhưng vẫn có tiền vật tư/);
  r[2].returned=true;r[2].returnNote='Thiếu ảnh';
  const t=D.summaryText({bien_xe:'93C15668',gara:'Gara A'},D.caseOf(V()),r,{miss:['CCCD'],bad:[]});
  assert.match(t,/93C15668/);assert.match(t,/Trả lại:\n- Ca lăng: Thiếu ảnh/);assert.match(t,/Giấy tờ còn thiếu:\n- CCCD/);
});

test('app: tab Duyệt giá riêng, Làm PASC giữ nguyên, lệnh có trong migration, nạp file',()=>{
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'mobile.html'),'utf8');
  const i=html.indexOf('tasco-tpax-dg.js?v='),j=html.indexOf('tasco-tpax-claims.js?v=');
  assert.ok(i>0&&i<j);
  const js=fs.readFileSync(path.join(root,'tasco-tpax-claims.js'),'utf8');
  assert.ok(js.includes("['pasc','Làm PASC'],['duyet','Duyệt giá']")&&js.includes('data-dp="duyet"')&&js.includes('style="--n:5"'));
  assert.ok(js.includes('if(dgHandle(e))return;')&&js.includes('if(rvHandle(e))return;'));
  for(const k of D.KINDS)assert.ok(js.includes("'"+k+"'"),k);
  const mig=fs.readFileSync(path.join(root,'supabase/migrations/20261222120000_tpax_jobs_kind_dg.sql'),'utf8');
  for(const k of D.KINDS.concat(['price_get','price_save','claim_approve','tt_edit','doc_review','guarantee_send']))assert.ok(mig.includes("'"+k+"'"),k);
  assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('./tasco-tpax-dg.js?v='));
  assert.ok(fs.readFileSync(path.join(root,'tasco-tpax-claims.css'),'utf8').includes('.tp-tabs-five'));
});

/* b136: khung tổng chi tiết, đối chiếu số thật của tờ trình 47B23593 (4.350.000 − 435.000 − 500.000 = 3.415.000) */
const REAL=()=>{const v=V({hang_muc:[
    hm(1,'A','Cửa sau phải','S',[0,350000,1000000],[0,350000,1000000],{tien_giam_gia:135000}),
    hm(2,'B','Tai xe trái','S',[0,350000,700000],[0,350000,700000],{tien_giam_gia:105000}),
    hm(3,'C','Lazang trước trái','S',[0,400000,800000],[0,400000,800000],{tien_giam_gia:120000}),
    hm(4,'D','Ốp tai xe trái','S',[0,300000,0],[0,300000,0],{tien_giam_gia:30000}),
    hm(5,'E','Ốp cửa sau phải','S',[0,500000,0],[0,300000,150000],{tien_giam_gia:45000})],
  bang_gia:{vcx:{pt_giam_gia_vtu:null,pt_giam_gia_nhan_cong:'10',pt_giam_gia_khac:'10'},chi_phi:{chi_phi_cau:0,chi_phi_keo:0,chi_phi_khac:0}},
  tinh_toan:{ls_duyet:{ngay_duyet:null,phe_duyet:'Duyệt chính'},ls_duyet_ct:[],
    ls_duyet_pt_ad_thue_mien_thuong:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,so_vu:1,tien_mien_thuong:500000}],
    ls_duyet_ttoan:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,tong_tien_dx:4400000,tong_tien_duyet:4350000,tong_tien_giam_gia:435000,tong_tien_khau_hao:0,tong_tien_giam_tru:0,tong_tien_mien_thuong:500000,tong_tien_thue:0,tong_tien_bt:3415000,tong_tien_bt_gom_vat:3415000}]}});
  return v;};

test('khung tổng: đủ các khoản, khớp số bồi thường TPAX',()=>{
  const v=REAL(),c=D.caseOf(v),r=D.toRows(v);
  const b=D.breakdown(r,c,[]);
  assert.equal(b.duyet,4350000);assert.equal(b.giam,435000);assert.equal(b.kh,0);assert.equal(b.mt,500000);
  assert.equal(b.bt,3415000);assert.equal(b.tpaxBt,3415000);assert.equal(b.diff,0);
  assert.equal(b.cut.nc+b.cut.son+b.cut.vt,b.giam);
  assert.equal(c.vai_tro,'Duyệt chính');
});

test('khung tổng: số vụ sửa thì khấu trừ = mức mỗi vụ × số vụ (ước tính); giảm trừ TPAX được trừ',()=>{
  const v=REAL();v.tinh_toan.ls_duyet_ttoan[0].tong_tien_giam_tru=100000;
  const c=D.caseOf(v),r=D.toRows(v);
  const b=D.breakdown(r,c,[{lh_nv:'VCX_MAIN',sdt:SDT,so_vu:2}]);
  assert.equal(b.mt,1000000);assert.equal(b.mtEst,true);
  assert.equal(b.otherSum,100000);
  assert.equal(b.bt,4350000-435000-100000-1000000);
});

test('giảm trừ theo %: duyệt giảm thì giảm trừ giảm theo (hồ sơ 47B10155: 50%)',()=>{
  const v=V({hang_muc:[hm(1,'A','Cửa trước trái','S',[0,200000,6431579],[0,200000,6431579],{tien_giam_gia:200000})],
    bang_gia:{vcx:{pt_giam_tru:'50'}},tinh_toan:{ls_duyet:{ngay_duyet:null},ls_duyet_ct:[],ls_duyet_pt_ad_thue_mien_thuong:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,so_vu:1,tien_mien_thuong:500000}],
      ls_duyet_ttoan:[{lh_nv:'VCX_MAIN',so_id_doi_tuong:SDT,tong_tien_duyet:6631579,tong_tien_giam_gia:200000,tong_tien_giam_tru:3215790,tong_tien_mien_thuong:500000,tong_tien_bt:2715789}]}});
  const c=D.caseOf(v),r=D.toRows(v);
  let b=D.breakdown(r,c,[]);
  assert.equal(b.other[0].v,3215790);assert.equal(b.other[0].rate,50);assert.equal(b.bt,2715789);
  r[0].a={...r[0].a,son:r[0].a.son-1395000};r[0].dkOff=true;r[0].dr=200000/(200000+r[0].a.son);
  b=D.breakdown(r,c,[]);
  assert.equal(b.other[0].v,2518290);assert.equal(b.bt,6431579-1395000-2518290-500000);
});

test('loại duyệt: đọc tờ trình mới nhất, chỉ đưa loại trong phạm vi đã trình',()=>{
  const rec=q=>({detail:{qua_trinh_xu_ly:q.map(nd=>({nd,ngay:'22/12/2026 10:00'}))}});
  const a=D.approvalChoices(rec(['Cán bộ cập nhật phương án tại màn hình phê duyệt','Trình phê duyệt giá khắc phục tổn thất kèm bồi thường, bảo lãnh','Trình phê duyệt giá khắc phục tổn thất']),{vai_tro:'Duyệt chính'});
  assert.equal(a.trinh.k,'pasc_bt_bl');assert.deepEqual(a.options.map(o=>o.k),['pasc_bt_bl','pasc']);assert.equal(a.def,'pasc_bt_bl');
  assert.equal(a.guarantee('pasc_bt_bl'),true);assert.equal(a.guarantee('pasc'),false);
  assert.deepEqual(D.approvalChoices(rec(['Trình phê duyệt giá khắc phục tổn thất']),{}).options.map(o=>o.k),['pasc']);
  assert.deepEqual(D.approvalChoices(rec(['Trình phê duyệt chi phí bồi thường kèm bảo lãnh']),{}).options.map(o=>o.k),['bt_bl']);
  assert.equal(D.approvalChoices(rec([]),{vai_tro:'Phối hợp/kiểm tra'}).phoiHop,true);
});

test('b137: câu lỗi của máy trung gian nói đúng sự thật, không đòi thao tác trên máy trung gian',()=>{
  const m=D.jobMsg('dg_approve','Chưa duyệt: trên máy trung gian hãy mở màn Phê duyệt tờ trình của hồ sơ này rồi bấm lại.');
  assert.match(m,/chưa tự mở được màn Phê duyệt/);assert.match(m,/không cần làm gì trên máy trung gian/);
  assert.doesNotMatch(m,/hãy mở màn/);
  assert.match(D.jobMsg('dg_approve','Đã bấm Duyệt nhưng TPAX chưa xác nhận (có thể đang chờ bấm xác nhận trên máy trung gian). Hãy kiểm tra trên TPAX.'),/bấm Tải lại để xem tờ trình đã được duyệt chưa/);
  assert.equal(D.jobMsg('dg_save','Lỗi khác'),'Lỗi khác');
  assert.equal(D.savedSomething('Không có gì khác với TPAX, không cần lưu.'),false);
  assert.equal(D.savedSomething('Đã lưu 2 nhóm, đọc lại khớp.'),true);
});

test('b138: duyệt giấy tờ — chưa có, chưa hợp lệ kèm ghi chú, chưa soát; bấm lại để bỏ dấu',()=>{
  const REQ=[{k:'gplx',l:'Bằng lái xe'},{k:'bg',l:'Báo giá'},{k:'tem',l:'Tem đăng kiểm'}];
  let m={};
  m=D.setDocMark(m,'gplx','bad');m=D.setDocNote(m,'gplx','Chưa có bằng lái VNeID');
  m=D.setDocMark(m,'bg','ok');
  let s=D.docState(REQ,{gplx:2,bg:1},m);
  assert.deepEqual(s.miss,['Tem đăng kiểm']);
  assert.deepEqual(s.bad,['Bằng lái xe: Chưa có bằng lái VNeID']);
  assert.deepEqual(s.pending,[]);assert.equal(s.ok,1);assert.equal(s.reviewed,2);
  assert.deepEqual(s.rows[0].notes,['Chưa có bằng lái VNeID']);
  m=D.setDocMark(m,'bg','ok');
  s=D.docState(REQ,{gplx:2,bg:1},m);
  assert.deepEqual(s.pending,['Báo giá']);assert.equal(s.ok,0);
});
