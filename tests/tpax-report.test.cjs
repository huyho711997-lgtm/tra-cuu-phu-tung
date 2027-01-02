const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('../tasco-tpax-report.js');
const row=(o={})=>({so_hs:'TPAX/XCG-01/2026/0000001',bien_xe:'47A11111',gara:'Carpla BMT',gdv:'huy.nq3@tpax.vn',ten_gdv:'Nguyễn Quang Huy',zone:'KVDV Đắk Lắk',
  trang_thai:'Kế toán duyệt',ma_trang_thai:'TPAX/TTHS/14',ngay_mo:'2026-12-09',ngay_tai_nan:'2026-12-08',so_tien:'2488000',du_phong:0,lh_nv:'VCX_MAIN',in_zone:true,
  ngay_duyet_hs:'20261211',ngay_duyet_bl:'20261211',ngay_nhan_hs:'20261210',ngay_chuyen_tt:'20261222',ngay_thanh_toan:null,tien_duyet:'2488000',uoc_ton_that:'2488000',hien_truong:'K',...o});

/* b487: màn Báo cáo tính từ hồ sơ TPAX — đổi đúng dạng hồ sơ webapp mà WeeklyReportEngine / KpiZoneCalc đọc */
test('trạng thái TPAX đổi sang mã trạng thái webapp (theo tên, rồi theo mã TTHS)',()=>{
  const T=[['Chờ giám định hiện trường','cho_giam_dinh_ht'],['Đã giám định hiện trường','da_giam_dinh_ht'],['Chờ giám định chi tiết','cho_gdct'],['Đã giám định chi tiết','da_gdct'],
    ['Chờ duyệt PASC','cho_duyet_pasc'],['Đã duyệt PASC','da_duyet_pasc'],['Chờ duyệt HSBT','cho_duyet_hsbt'],['Đã duyệt HSBT','da_duyet_hsbt'],['Đã duyệt bảo lãnh','da_duyet_bao_lanh'],
    ['Chờ duyệt ĐNTT','cho_duyet_dntt'],['Kế toán duyệt','kt_duyet'],['Đã thanh toán','da_thanh_toan'],['HSBT hủy','tu_choi']];
  for(const [n,k] of T)assert.equal(R.statusKey(n,''),k,n);
  assert.equal(R.statusKey('tên mới lạ','TPAX/TTHS/11'),'da_duyet_bao_lanh');
  assert.equal(R.statusKey('Trạng thái lạ','TPAX/TTHS/99'),'Trạng thái lạ','lạ thì giữ nguyên chữ TPAX');
});
test('ngày TPAX: yyyymmdd, yyyy-mm-dd, dd/mm/yyyy; 30000101 và ngày sai là chưa có',()=>{
  assert.equal(R.ymd('20261229'),'2026-12-29');assert.equal(R.ymd('2026-12-09'),'2026-12-09');assert.equal(R.ymd('28/12/2026'),'2026-12-28');
  for(const v of ['30000101','',' ',null,undefined,'20261332','20260230'])assert.equal(R.ymd(v),'',String(v));
});
test('GĐV gộp theo tài khoản, về đúng tên chuẩn webapp (Nguyễn Quang Huy_DL)',()=>{
  const rows=[row(),row({so_hs:'B',gdv:'phuc.hv@tpax.vn',ten_gdv:'Huỳnh Văn Phúc'}),row({so_hs:'C',gdv:'phuc.hv@tpax.vn',ten_gdv:'Huỳnh Văn Phúc'}),row({so_hs:'D',gdv:'phuc.hv@tpax.vn',ten_gdv:'Đào Duy Ngọc'})];
  const {claims}=R.toClaims(rows);
  assert.equal(claims['TPAX/XCG-01/2026/0000001'].gdvTiepNhan,'Nguyễn Quang Huy_DL');
  assert.equal(claims.D.gdvTiepNhan,'Huỳnh Văn Phúc','hồ sơ cùng tài khoản lấy họ tên chiếm đa số');
  assert.equal(claims.D.gdvHo,'Huỳnh Văn Phúc');
});
test('hồ sơ đã duyệt: ngày duyệt, số tiền duyệt, TNDS/VCX, hiện trường, gara',()=>{
  const c=R.toClaim(row());
  assert.equal(c.trangThai,'kt_duyet');assert.equal(c.ngayMoHs,'2026-12-09');assert.equal(c.toTrinhNgayDuyet,'2026-12-11');assert.equal(c.ngayNhanDuHoSo,'2026-12-22','Chuyển ĐNTT theo ngày chuyển thanh toán');assert.equal(c.ngayNhanHs,'2026-12-10');
  assert.equal(c.ttbtSoTienBoiThuong,'2488000');assert.equal(c.ttbtTongSoTienBoiThuong,'2488000');assert.equal(c.duPhongBoiThuong,'','hồ sơ đã đóng có dự phòng 0 như webapp');assert.equal(R.toClaim(row({du_phong:null})).duPhongBoiThuong,'2488000','chưa đọc được dự phòng thì lấy ước tổn thất');
  assert.equal(c.loaiHoSo,'VCX');assert.equal(c.giamDinhHienTruong,'Không');assert.equal(c.tenGaraVietTat,'Carpla BMT');assert.equal(c.ngayThanhToan,'');
  assert.equal(R.toClaim(row({lh_nv:'TNDS_BB_TS'})).loaiHoSo,'TNDS');assert.equal(R.toClaim(row({hien_truong:'D'})).giamDinhHienTruong,'Có');
  assert.equal(R.toClaim(row({ngay_duyet_hs:'30000101',ngay_duyet_bl:'20261215'})).toTrinhNgayDuyet,'2026-12-15','chưa có ngày duyệt HS thì lấy ngày duyệt bảo lãnh');
});
test('hồ sơ chưa duyệt / bị hủy: không có số tiền bồi thường, giữ dự phòng',()=>{
  const c=R.toClaim(row({trang_thai:'Chờ giám định chi tiết',ma_trang_thai:'TPAX/TTHS/04',ngay_duyet_hs:'30000101',ngay_duyet_bl:'30000101',ngay_nhan_hs:'30000101',ngay_chuyen_tt:'30000101',du_phong:60000000,so_tien:'55000000'}));
  assert.equal(c.toTrinhNgayDuyet,'');assert.equal(c.ttbtSoTienBoiThuong,'');assert.equal(c.duPhongBoiThuong,'60000000');assert.equal(c.uocThietHai,'55000000');assert.equal(c.ngayNhanDuHoSo,'');
  const h=R.toClaim(row({trang_thai:'HSBT hủy',ma_trang_thai:'TPAX/TTHS/17',tien_duyet:'490000',ngay_duyet_hs:'30000101',ngay_duyet_bl:'30000101'}));
  assert.equal(h.trangThai,'tu_choi');assert.equal(h.ttbtSoTienBoiThuong,'');
});
test('chỉ lấy hồ sơ còn trong danh sách TPAX (in_zone), có ngày mở sớm nhất để báo kỳ thiếu dữ liệu',()=>{
  const s=R.toClaims([row({so_hs:'A',ngay_mo:'2026-12-09'}),row({so_hs:'B',ngay_mo:'2026-11-29'}),row({so_hs:'C',ngay_mo:'2026-10-01',in_zone:false})]);
  assert.deepEqual(Object.keys(s.claims).sort(),['A','B']);assert.equal(s.firstOpen,'2026-11-29');assert.equal(s.count,2);
});
test('chỉ đọc cột cần cho báo cáo, không kéo cả detail; không ghi lên Supabase',()=>{
  assert.ok(!/(^|,)detail(,|$)/.test(R.COLS),'không chọn cả cột detail');
  assert.ok(R.COLS.includes('ngay_duyet_hs:detail->ho_so->>ngay_duyet_hs'));
  const src=fs.readFileSync(require.resolve('../tasco-tpax-report.js'),'utf8');
  assert.ok(!/\.(insert|update|upsert|rpc)\(|\)\.delete\(/.test(src),'không có lệnh ghi');
  assert.ok(!/\.channel\(/.test(src),'không mở Realtime (giữ egress)');
});
test('tải lần sau chỉ lấy dòng đổi (updated_at), dòng ra khỏi Zone thì bỏ; đổi tài khoản thì tải lại từ đầu',async()=>{
  let calls=[];const data={full:[row({so_hs:'A',updated_at:'2027-01-01T00:00:00Z'}),row({so_hs:'B',updated_at:'2027-01-01T01:00:00Z'})],inc:[row({so_hs:'B',in_zone:false,updated_at:'2027-01-02T00:00:00Z'}),row({so_hs:'C',updated_at:'2027-01-02T00:00:01Z'})]};
  const q=(table)=>{const st={table,inc:false};const o={select(){return o;},gt(){st.inc=true;return o;},eq(){return o;},order(){return o;},
    range(){calls.push(st.inc?'inc':'full');return Promise.resolve({data:st.inc?data.inc:data.full,error:null});},
    maybeSingle(){return Promise.resolve({data:{last_ok_at:'2027-01-02T13:01:00Z'},error:null});}};return o;};
  R.configure({client:()=>({from:q})});R.reset();
  let s=await R.load({owner:'u1'});assert.deepEqual(Object.keys(s.claims).sort(),['A','B']);assert.equal(s.syncAt,'2027-01-02T13:01:00Z');
  s=await R.load({owner:'u1'});assert.deepEqual(calls,['full'],'trong 3 phút dùng lại, không gọi mạng');
  s=await R.load({owner:'u1',force:true});assert.deepEqual(Object.keys(s.claims).sort(),['A','C']);assert.deepEqual(calls,['full','inc']);
  await R.load({owner:'u2'});assert.deepEqual(calls,['full','inc','full']);
});
test('màn Báo cáo dùng hồ sơ TPAX cho 3 tab, trang Tiến độ vẫn dùng Firebase',()=>{
  const html=fs.readFileSync('mobile.html','utf8'),wk=html.match(/<script id="tascoWeekly">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(wk));
  assert.ok(html.includes('<script src="tasco-tpax-report.js?v=493-du-phong"></script>'));
  assert.ok(html.includes('window.TascoTpaxReport?.configure({client:()=>supabase});'));
  assert.ok(wk.includes("eng.compute({claims:reportClaims(),users,rules,period,nowMs:Date.now()})"));
  assert.ok(wk.includes("kcalc.fromClaims(reportClaims(),statusMap)"));
  assert.ok(wk.includes("eng.annual({claims:reportClaims(),users,rules,year:ySel})"));
  assert.ok(wk.includes("return t==='prog'?['claims']:t==='kpi'?['tpax','rules','kpi']:['tpax','rules'];"));
  assert.ok(wk.includes("page==='wkreport'?['rules','kpi']:Object.keys(PATH)"),'màn Báo cáo không mở luồng pending_claims');
  assert.ok(wk.includes("Object.entries(visibleClaims()).forEach"),'Tiến độ vẫn đọc pending_claims');
  assert.ok(!wk.includes('đọc trực tiếp từ Firebase của webapp giám định, tự cập nhật'),'không còn ghi nguồn Firebase ở báo cáo tuần');
  assert.ok(fs.readFileSync('sw.js','utf8').includes("'./tasco-tpax-report.js?v=493-du-phong'"),'có trong cache sw');
});
test('b490: khối bộ lọc gọn — Tuần/Tháng/Tuỳ chọn và kỳ chung một hàng, mũi tên nằm trong ô kỳ',()=>{
  const html=fs.readFileSync('mobile.html','utf8'),wk=html.match(/<script id="tascoWeekly">([\s\S]*?)<\/script>/)[1];
  assert.ok(wk.includes('<div class="wk-bar"><div class="wk-seg" role="group" aria-label="Loại kỳ báo cáo">'));
  assert.ok(wk.includes("ctl=pillHtml('Tháng '+kSel.m+'/'+kSel.y,true)")&&wk.includes("ctl=pillHtml('Năm '+ySel,false)"));
  assert.ok(!wk.includes('stepHtml('),'bỏ hàng kỳ cũ 3 ô');
  assert.ok(wk.includes('data-wk="step" data-v="-1" aria-label="Kỳ trước"')&&wk.includes('data-wk="unit"')&&wk.includes('data-wk="month"'),'giữ nguyên các nút bấm cũ');
  assert.match(html,/\.wk-pill>button\.wk-pill-c\{display:flex/);
});
test('b491: báo cáo xe & bồi thường mở trong tháng — cùng cách tính webapp',()=>{
  const rows=[row({so_hs:'A',bien_xe:'47A1',ngay_mo:'2026-12-03',du_phong:5000000,lh_nv:'VCX_MAIN',gara:'G1',trang_thai:'Chờ giám định chi tiết',ma_trang_thai:'TPAX/TTHS/04',ngay_duyet_hs:'30000101',ngay_duyet_bl:'30000101'}),
    row({so_hs:'B',bien_xe:'47a1',ngay_mo:'2026-12-03',du_phong:0,so_tien:'2000000',lh_nv:'TNDS_BB_TS',gara:'',trang_thai:'HSBT hủy',ma_trang_thai:'TPAX/TTHS/17',ngay_duyet_hs:'30000101',ngay_duyet_bl:'30000101'}),
    row({so_hs:'C',bien_xe:'47B2',ngay_mo:'2026-11-29',gara:'G1',ngay_duyet_hs:'20261205',tien_duyet:'3000000'}),
    row({so_hs:'D',bien_xe:'47C3',ngay_mo:'2027-01-01',gara:'G2',ngay_duyet_hs:'30000101',ngay_duyet_bl:'30000101'})];
  const L={cho_gdct:'Chờ GĐCT',kt_duyet:'KT duyệt',tu_choi:'Từ chối'};
  const m=R.monthlyOpened(R.toClaims(rows).claims,{year:2026,month:12,statusLabel:L});
  assert.equal(m.total,2,'chỉ hồ sơ có ngày mở trong tháng (kể cả hủy, như webapp)');assert.equal(m.vehicles,1,'gộp biển số trùng');
  assert.equal(m.reserve,5000000,'dự phòng lấy đúng cột dự phòng');assert.equal(m.avg,2500000);assert.equal(m.withReserve,1);assert.equal(m.vcx.count,1);assert.equal(m.tnds.count,1);
  assert.equal(m.days[2].count,2);assert.equal(m.days.length,31);
  assert.equal(m.approvedTotal,3000000,'tiền duyệt theo ngày duyệt trong tháng, không theo ngày mở');assert.equal(m.approvedCount,1);
  assert.deepEqual(m.gara.map(g=>[g.label,g.count,g.approved]),[['G1',1,3000000],[R.NO_GARA,1,0]],'gara chưa xác định nằm cuối');
  assert.deepEqual(m.status.map(s=>[s.label,s.count]),[['Chờ giám định chi tiết',1],['HSBT hủy',1]],'tên trạng thái như TPAX, thứ tự theo quy trình');
  const html=fs.readFileSync('mobile.html','utf8'),wk=html.match(/<script id="tascoWeekly">([\s\S]*?)<\/script>/)[1];
  assert.ok(wk.includes("['veh','Xe & BT']")&&wk.includes('function vehHtml()')&&wk.includes('window.TascoTpaxReport.monthlyOpened(reportClaims()'));
});
test('b492: bỏ đoạn ghi chú cách tính cuối các tab Báo cáo và dòng chân trang',()=>{
  const html=fs.readFileSync('mobile.html','utf8'),wk=html.match(/<script id="tascoWeekly">([\s\S]*?)<\/script>/)[1];
  assert.ok(!wk.includes('tpStamp')&&!/Cách tính giống báo cáo|Công thức giống trang KPI Zone|Hồ sơ tính theo ngày mở/.test(wk));
  assert.ok(!html.includes('Chỉ quản trị viên xem được. Hồ sơ lấy từ TPAX'));
});
test('b493: nhắc thiếu dữ liệu cho số tính theo ngày duyệt / lũy kế trong 90 ngày đầu dữ liệu',()=>{
  const html=fs.readFileSync('mobile.html','utf8'),wk=html.match(/<script id="tascoWeekly">([\s\S]*?)<\/script>/)[1];
  assert.ok(wk.includes("const tpLag=(startYmd,what)=>")&&wk.includes("d.setDate(d.getDate()-90)"));
  assert.ok(wk.includes("tpLag(c.year+'-'+pad2(c.month)+'-01'"),'KPI tháng');
  assert.ok(wk.includes("tpLag(result.period.startYmd,"),'Tuần');
});
