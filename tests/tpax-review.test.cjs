const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const R=require('../tasco-tpax-review.js');

const doc=(ma,tt,extra)=>Object.assign({ma_hs:'TPAX/GTTL/'+ma,ten:'x',trang_thai:tt,hop_le:null,ghi_chu:null,trang_thai_xoa:'K'},extra||{});
const TT=[
  {ten:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:20261223023719,lh_nv:'VCX_MAIN',muc_do_ten:'Vỡ',chinh_hang:'K',gia_duyet:700000,tien_giam_gia:70000},
  {ten:'Đèn pha trái',hang_muc:'TPAX/HMTT/XCG/0101',so_id_doi_tuong:20261223023719,lh_nv:'VCX_MAIN',muc_do_ten:'Vỡ',chinh_hang:'C',gia_duyet:300000,tien_giam_gia:30000},
  {ten:'Ca lăng',hang_muc:'TPAX/HMTT/XCG/0027',so_id_doi_tuong:20261223023719,lh_nv:'VCX_MAIN',muc_do_ten:'Xước',chinh_hang:'K',gia_duyet:0,tien_giam_gia:0}];
const rec=over=>Object.assign({so_hs:'TPAX/XCG-01/2026/0007884',bien_xe:'93C15668',gara:'Gara Quang Minh',trang_thai:'Chờ duyệt PASC',ma_trang_thai:'TPAX/TTHS/06',
  detail:{ho_so:{ten_nsd:'Huỳnh Văn Phúc',dthoai_nsd:'0961532432',hang_xe_ten:'FORD',hieu_xe_ten:'RANGER',nam_sx:2022},
    ho_so_giay_to:['01','03','04','05','06','14','15','17','19'].map(m=>doc(m,'D'))},ton_that:JSON.parse(JSON.stringify(TT))},over||{});

test('loại tiền và tên bộ phận của dòng báo giá',()=>{
  assert.equal(R.loaiOf('Cản trước'),'PT');
  assert.equal(R.loaiOf('Sơn cản trước'),'SON');
  assert.equal(R.loaiOf('Gò hàn cản trước'),'NC');
  assert.equal(R.loaiOf('Tháo lắp đèn pha'),'NC');
  assert.equal(R.loaiOf('Cản trước','Nhân công'),'NC');
  assert.equal(R.partName('Sơn lại cản trước'),'can truoc');
  assert.equal(R.partName('Công tháo lắp đèn pha trái'),'den pha trai');
});

test('ghép hạng mục: đúng tên là hạng mục chính; chi tiết phụ là hạng mục phụ, mức độ Chưa xác định',()=>{
  const m1=R.match('Sơn cản trước',TT);
  assert.equal(m1.ten_hm,'Cản trước');assert.equal(m1.phu,false);assert.equal(m1.muc_do_ten,'Vỡ');
  const m2=R.match('Ốp cản trước',TT);
  assert.equal(m2.ten_hm,'Cản trước');assert.equal(m2.phu,true);assert.equal(m2.muc_do_ten,'Chưa xác định');
  const m3=R.match('Pát bắt đèn pha trái',TT);
  assert.equal(m3.ten_hm,'Đèn pha trái');assert.equal(m3.phu,true);
  assert.equal(R.match('Gương chiếu hậu phải',TT),null);
  /* tên quen gọi qua danh mục TPAX */
  assert.equal(R.match('Mặt ca lăng',TT,n=>n==='mat ca lang'?'Ca lăng':null).ten_hm,'Ca lăng');
});

test('AI đọc báo giá: giữ đúng từng dòng, bỏ dòng tổng, đọc số kiểu 1.200.000',()=>{
  const r=R.parseAi('```json\n{"gara":"Gara Quang Minh","lines":[{"ten":"Cản trước","loai":"PT","sl":1,"don_gia":"2.000.000","tien":"2.000.000"},{"ten":"Sơn cản trước","loai":"SON","sl":1,"tien":800000},{"ten":"Gò hàn cản trước","sl":1,"tien":300000},{"ten":"Ốp cản trước","loai":"PT","sl":2,"don_gia":150000},{"ten":"Tổng cộng","tien":3400000}]}\n```');
  assert.equal(r.gara,'Gara Quang Minh');
  assert.deepEqual(r.lines.map(x=>[x.ten,x.loai,x.sl,x.tien]),[['Cản trước','PT',1,2000000],['Sơn cản trước','SON',1,800000],['Gò hàn cản trước','NC',1,300000],['Ốp cản trước','PT',2,300000]]);
  assert.throws(()=>R.parseAi('không đọc được'),/AI không trả/);
  assert.throws(()=>R.parseAi('{"lines":[]}'),/không thấy dòng/);
});

test('dựng khung: ghép hạng mục, duyệt mặc định = trình, nơi sửa theo hạng mục, giảm giá theo TPAX',()=>{
  const s=R.build({gara:'',lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:2000000},{ten:'Ốp cản trước',loai:'PT',sl:1,tien:300000},{ten:'Gương phải',loai:'PT',sl:1,tien:900000}]},rec());
  assert.equal(s.lines.length,3);
  assert.equal(s.gara,'Gara Quang Minh');
  assert.equal(s.gg,10);
  assert.deepEqual(s.lines.map(l=>[l.ten_hm,l.phu,l.muc_do_ten,l.duyet,l.ch]),[['Cản trước',false,'Vỡ',2000000,'K'],['Cản trước',true,'Chưa xác định',300000,'K'],['',false,'Chưa xác định',900000,'']]);
});

test('tổng: khấu hao chỉ phụ tùng, giảm giá, chênh lệch, dòng trống / chưa ghép',()=>{
  const s=R.sheet({gg:10,lines:[
    {id:'a',ten_bg:'Cản trước',loai:'PT',tien:2000000,duyet:1800000,kh:20,hang_muc:'X'},
    {id:'b',ten_bg:'Sơn cản trước',loai:'SON',tien:800000,duyet:600000,kh:20,hang_muc:'X'},
    {id:'c',ten_bg:'Gò cản',loai:'NC',tien:300000,duyet:null,hang_muc:''}]});
  const t=R.totals(s);
  assert.equal(R.lineAfter(s.lines[0]),1440000);
  assert.equal(R.lineAfter(s.lines[1]),600000);
  assert.equal(t.trinh,3100000);assert.equal(t.duyet,2040000);assert.equal(t.kh,360000);
  assert.equal(t.giam,204000);assert.equal(t.sau,1836000);assert.equal(t.chenh,1264000);
  assert.equal(t.empty,1);assert.equal(t.unmatched,1);
  assert.deepEqual(t.by.SON,{trinh:800000,duyet:600000});
});

test('lệnh price_save: từng dòng + gộp theo hạng mục (phụ tùng / nhân công / sơn)',()=>{
  const s=R.sheet({gg:10,lines:[
    {id:'a',ten_bg:'Cản trước',loai:'PT',tien:2000000,duyet:1800000,kh:20,hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:'1',ch:'K'},
    {id:'b',ten_bg:'Sơn cản trước',loai:'SON',tien:800000,duyet:600000,hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:'1'},
    {id:'c',ten_bg:'Ốp lạ',loai:'PT',tien:100000,duyet:100000}]});
  const r=R.saveRows(s);
  assert.equal(r.lines.length,3);assert.equal(r.lines[0].duyet_sau_kh,1440000);assert.equal(r.lines[1].kh,0);
  assert.equal(r.items.length,1);
  assert.deepEqual([r.items[0].PT,r.items[0].SON,r.items[0].kh,r.items[0].chinh_hang],[{trinh:2000000,duyet:1440000},{trinh:800000,duyet:600000},20,'K']);
  assert.deepEqual(r.unmatched,['Ốp lạ']);
  assert.equal(r.giam_gia_pt,10);assert.equal(r.tong_sau,R.totals(s).sau);
});

test('gán nơi sửa hàng loạt: đổi mọi dòng, chỉ gửi tt_edit cho hạng mục đang khác',()=>{
  const s=R.sheet({lines:[{ten_bg:'A',ch:'K'},{ten_bg:'B',ch:'C'}]});
  const r=R.bulkCh(s,rec(),'C');
  assert.equal(r.lines,1);assert.ok(s.lines.every(l=>l.ch==='C'));
  assert.deepEqual(r.rows.map(x=>x.hang_muc),['TPAX/HMTT/XCG/0497','TPAX/HMTT/XCG/0027']);
  assert.deepEqual(r.rows[0].patch,{chinh_hang:'C'});
});

test('kho giá tham khảo: cùng loại hàng, cụm giá lặp lại nhiều và mới',()=>{
  const now='2026-12-22T00:00:00Z',d=n=>new Date(Date.parse(now)-n*864e5).toISOString();
  const rows=[{gia_duyet:1400000,chinh_hang:'Không chính hãng',ngay_bao_gia:d(10)},{gia_duyet:1420000,chinh_hang:'Không chính hãng',ngay_bao_gia:d(20)},{gia_duyet:1380000,chinh_hang:'Không chính hãng',ngay_bao_gia:d(30)},
    {gia_duyet:2500000,chinh_hang:'Không chính hãng',ngay_bao_gia:d(400)},{gia_duyet:4200000,chinh_hang:'Chính hãng',ngay_bao_gia:d(5)}];
  const a=R.refAdvice(rows,'K',now);
  assert.equal(a.price,1400000);assert.equal(a.n,3);assert.equal(a.total,4);assert.equal(a.max,2500000);
  assert.equal(R.refAdvice(rows,'C',now).price,4200000);
  assert.equal(R.refAdvice([],'K',now),null);
});

test('tin Gửi Zalo gom dòng điều chỉnh, dòng chưa duyệt, giấy tờ thiếu / chưa hợp lệ',()=>{
  const r=rec();r.detail.ho_so_giay_to=r.detail.ho_so_giay_to.filter(x=>!/GTTL\/17$/.test(x.ma_hs));r.detail.ho_so_giay_to[0].hop_le='0';r.detail.ho_so_giay_to[0].ghi_chu='Thiếu chữ ký';
  const s=R.sheet({gg:10,lines:[{ten_bg:'Cản trước',loai:'PT',tien:2000000,duyet:1800000,kh:20,ghi_chu:'Không chính hãng'},{ten_bg:'Ốp cản',loai:'PT',tien:300000,duyet:null},{ten_bg:'Sơn',loai:'SON',tien:500000,duyet:500000}]});
  const m=R.zaloMsg(r,s);
  assert.match(m,/^Hồ sơ 93C15668 \(TPAX\/XCG-01\/2026\/0007884\) - Gara Quang Minh/);
  assert.match(m,/Duyệt giá: trình 2\.800\.000 đ, duyệt 1\.746\.000 đ \(đã giảm giá 10%\)\./);
  assert.match(m,/Điều chỉnh:\n- Cản trước: 2\.000\.000 -> 1\.440\.000 \(khấu hao 20%\)\. Không chính hãng/);
  assert.match(m,/Chưa duyệt:\n- Ốp cản/);
  assert.match(m,/Giấy tờ còn thiếu:\n- Tem đăng kiểm/);
  assert.match(m,/Giấy tờ chưa hợp lệ:\n- Thông báo tai nạn: Thiếu chữ ký/);
  assert.equal(R.zaloLink('+84961532432'),'https://zalo.me/0961532432');
  assert.match(R.submitterMsg(rec(),s),/Chào Huỳnh Văn Phúc,\nHồ sơ 93C15668 .* đã được duyệt giá 1\.746\.000 đ\./);
});

test('Hoàn tất: cảnh báo giấy tờ và dòng giá chưa xong; ý kiến mặc định',()=>{
  const ok=R.sheet({lines:[{ten_bg:'Cản trước',loai:'PT',tien:1,duyet:1,hang_muc:'X'}]});
  assert.equal(R.gate(rec(),ok).ok,true);
  const g=R.gate(rec(),R.sheet({lines:[{ten_bg:'A',tien:1,duyet:null}]}));
  assert.deepEqual(g.price,['1 dòng chưa nhập tiền duyệt','1 dòng chưa ghép hạng mục hệ thống']);
  assert.deepEqual(R.gate(rec(),null).price,['Khung duyệt giá chưa có dòng nào']);
  assert.equal(R.APPROVE_TEXT,'Đồng ý phê duyệt');
  assert.equal(R.closed(rec({trang_thai:'HSBT hủy',ma_trang_thai:'TPAX/TTHS/17'})),true);
});

test('app: tab Làm PASC, nạp file, lệnh có trong migration',()=>{
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'mobile.html'),'utf8');
  const i=html.indexOf('tasco-tpax-review.js?v='),j=html.indexOf('tasco-tpax-claims.js?v=');
  assert.ok(i>0&&i<j);
  const js=fs.readFileSync(path.join(root,'tasco-tpax-claims.js'),'utf8');
  assert.ok(js.includes("['pasc','Làm PASC']")&&js.includes('data-dp="pasc"')&&js.includes('if(rvHandle(e))return;'));
  const pasc=js.slice(js.indexOf('  const RV=()=>root.TascoTpaxReview'),js.indexOf('  const DG=()=>root.TascoTpaxDg'));
  assert.doesNotMatch(pasc,/rvJob\(|['"](?:price_get|price_save|claim_approve)['"]/);
  const mig=fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>/review/.test(f)).map(f=>fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8')).join('\n');
  for(const k of R.KINDS.concat(['tt_photo','photos_cloud','doc_upload']))assert.ok(mig.includes("'"+k+"'"),k);
  assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('./tasco-tpax-review.js?v='));
});
test('tổng quan PASC gọn: không có dòng thì không hiển thị ba số 0, có dữ liệu giữ đúng tiền',()=>{
  const vm=require('node:vm'),src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const ctx={RVI:{shield:'<svg/>'},esc:String,ago:()=>''};vm.createContext(ctx);
  ctx.openSo='S';ctx.rvLocked=()=>false;vm.runInContext(src.slice(src.indexOf('  function rvSummaryHtml('),src.indexOf('  function rvHtml(')),ctx);
  const record=rec(),info=R.info(record);
  let st={loaded:true,s:null},h=ctx.rvSummaryHtml(record,st,info,R.pascPlan(null,record).total,R);
  assert.match(h,/Chưa có báo giá/);assert.doesNotMatch(h,/tp-rv-summary-values|<dd>/);
  st.loaded=false;assert.match(ctx.rvSummaryHtml(record,st,info,R.pascPlan(null,record).total,R),/Đang tải/);
  const s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,don_gia:2000000,tien:2000000}]},record,{src:'AI'});
  s.lines[0].duyet=1700000;st={loaded:true,s};const t=R.pascPlan(s,record).total;h=ctx.rvSummaryHtml(record,st,info,t,R);
  assert.match(h,/1 dòng/);assert.match(h,/Bản nháp/);
  for(const n of [t.gara,t.proposal,t.net])assert.ok(h.includes('<dd>'+R.fmt(n)+'</dd>'));
});

test('PASC gộp đúng đối tượng/hạng mục, giảm có trọng số tiền đề xuất như TPAX và không dùng khấu hao',()=>{
  const record=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:1000000},{ten:'Cản trước',loai:'PT',sl:2,tien:3000000}]},record);
  s.lines[0].rate=10;s.lines[1].rate=20;s.lines[0].duyet=900000;s.lines[0].kh=50;
  const plan=R.pascPlan(s,record),c=plan.rows[0].cost.PT;
  assert.equal(plan.complete,true);assert.deepEqual(c,{gara:4000000,proposal:3900000,rate:17.69,discount:689910});
  assert.equal(plan.total.net,3210090);assert.equal(R.sheet(s).lines[0].rate,10);
  record.ton_that[0].thay_the_sc='S';
  assert.equal(R.pascPlan(s,record).rows[0].cost.PT.gara,4000000,'vật tư giữ nguyên cột dù hạng mục Sửa chữa');
  assert.equal(R.pascPlan(s,record).rows[0].qty,3);
});
test('PASC chặn dòng chưa ghép, dòng khớp một phần, sai số tiền và khóa trùng',()=>{
  const record=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:1000}]},record);
  for(const patch of [{phu:true},{duyet:2000},{rate:101},{so_id_doi_tuong:''},{hang_muc:''}]){
    const d=JSON.parse(JSON.stringify(s));Object.assign(d.lines[0],patch);assert.equal(R.pascPlan(d,record).complete,false);assert.equal(R.pascPlan(d,record).total.net,null);
  }
  record.ton_that.push({...record.ton_that[0]});assert.equal(R.pascPlan(s,record).complete,false);
});
test('PASC bản nháp có bố cục đề xuất và xem trước, không hiển thị thao tác duyệt/ghi TPAX cũ',()=>{
  const vm=require('node:vm'),src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const record=rec(),s=R.build({lines:[{ten:'Cản trước',loai:'PT',sl:1,tien:1000000}]},record);
  const state={s,loaded:true,ref:new Map(),saved:R.stamp(s)};
  const ctx={RV:()=>R,RVI:{shield:'<svg/>',ai:'',cam:'',warn:'',save:''},esc:String,rvGet:()=>state,openSo:record.so_hs,rvBgPhotos:()=>[],rvRefHtml:()=>'',LOAI_S:{PT:'PT',NC:'NC',SON:'Sơn'}};
  Object.assign(ctx,{rvStage:()=>({k:'open',t:''}),rvLocked:()=>false});vm.createContext(ctx);vm.runInContext(src.slice(src.indexOf('  function rvSummaryHtml('),src.indexOf('  function rvPaint(')),ctx);
  const h=ctx.rvHtml(record);
  assert.match(h,/Đề xuất/);assert.match(h,/Lưu nháp/);assert.match(h,/Xem trước TPAX/);assert.match(h,/Đã lưu nháp/);assert.match(h,/data-rv-edit=/);assert.match(h,/data-rv-gg/);
  assert.doesNotMatch(h,/Duyệt hồ sơ|Lưu lên TPAX|Lấy từ TPAX|Khấu hao|<select/);
  state.loadError=true;assert.match(ctx.rvHtml(record),/Tải lại bản nháp/);assert.doesNotMatch(ctx.rvHtml(record),/data-rv-add/);
});

test('PASC form tính trực tiếp tiền gara, giữ số lượng thập phân và đề xuất đã chỉnh',()=>{
  assert.equal(R.pascDecimal('3,6'),3.6);assert.equal(R.pascDecimal('3.600'),3.6);
  for(const bad of ['', '-1','3..6','1,2,3','99x'])assert.equal(R.pascDecimal(bad),null);
  const l={ten_bg:'Sơn cản',sl:3.6,don_gia:250000,tien:900000,duyet:900000,rate:10};
  assert.equal(R.pascQuoteTotal(l),900000);assert.equal(R.pascAfter({},l),810000);
  l.sl=4;R.pascRecalc(l);assert.deepEqual([l.tien,l.duyet],[1000000,1000000]);
  l.duyet=800000;l.don_gia=300000;R.pascRecalc(l);assert.deepEqual([l.tien,l.duyet],[1200000,800000]);
  assert.equal(R.pascEditErrors({},l).length,0);
  l.duyet=1300000;assert.match(R.pascEditErrors({},l).join(' '),/Đề xuất/);
  l.duyet=0;l.rate=0;assert.equal(R.pascEditErrors({},l).length,0);
  l.rate=NaN;assert.match(R.pascEditErrors({},l).join(' '),/Giảm giá/);
  l.rate=0;l.tien=100;assert.match(R.pascEditErrors({},l).join(' '),/chưa khớp/);
});

test('b453 khấu hao ở dòng nháp: tính sau giảm, gộp theo hạng mục và điền vào phương án',()=>{
  const R=require('../tasco-tpax-review.js'),P=require('../tasco-tpax-plan.js');
  const l={loai:'PT',sl:1,don_gia:1003776,tien:1003776,duyet:1003776,kh:15,rate:null,ten_bg:'Nước làm mát',hang_muc:'A',so_id_doi_tuong:'1',lh_nv:''};
  assert.equal(R.pascKh({gg:0},l),150566);
  assert.equal(R.pascKh({gg:0},{...l,loai:'NC'}),0);
  assert.ok(R.pascEditErrors({gg:0},{...l,kh:120}).some(x=>/Khấu hao/.test(x)));
  const rec={ton_that:[{hang_muc:'A',ten:'Két nước',so_id_doi_tuong:'1'}]};
  assert.equal(R.pascPlan({gg:0,lines:[l]},rec).rows[0].kh,15);
  assert.equal(R.pascPlan({gg:0,lines:[l,{...l,kh:0}]},rec).rows[0].khMix,true);
  const pa={rows:[{hang_muc:'A',vt:1003776}]},plan={rows:{A:{kh:0}}};
  assert.match(P.fillKh(pa,plan,{rows:[{hang_muc:'A',ten:'Két nước',kh:15}]}),/0% → 15%/);
  assert.equal(plan.rows.A.kh,15);
});
