const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const R=require('../tasco-tpax-review.js');

const doc=(ma,tt,extra)=>Object.assign({ma_hs:'TPAX/GTTL/'+ma,ten:'x',trang_thai:tt,hop_le:null,ghi_chu:null,trang_thai_xoa:'K'},extra||{});
const rec=(over)=>Object.assign({
  so_hs:'TPAX/XCG-01/2026/0007884',bien_xe:'93C15668',gara:'Gara Quang Minh',trang_thai:'Chờ duyệt PASC',ma_trang_thai:'TPAX/TTHS/06',
  detail:{
    ho_so:{ngay_xr:'16/12/2026 16:00',gplx_so:'660901798060',thoi_han_gplx:'17/12/2025 - 17/12/2030',dangkiem_so:'VB-0894786',thoi_han_dangkiem:'13/07/2026 - 12/07/2027',
      hieu_luc:'14:11 20/12/2025 - 14:11 20/12/2026',ten_nsd:'Huỳnh Văn Phúc',dthoai_nsd:'0961532432',dia_diem:'Buôn Ma Thuột',nguyen_nhan:'Va chạm'},
    ds_vu_tt:[{}],
    ho_so_giay_to:['01','03','03-1','04','05','06','14','15','17','19'].map(m=>doc(m,'D')).concat([doc('02','C'),doc('41','D',{ten:'Thanh lý hợp đồng'})]),
    qua_trinh_xu_ly:[{nd:'Duyệt bồi thường: 4,805,000',ten:'Hồ Quang Huy',ngay:'18/12/2026 14:55'}],
    thu_huong:[{ten:'CONG TY QUANG MINH',tien:4850000,pttt:'CK',ten_ngan_hang:'MB',loai_hthi:'Thụ hưởng'}]
  },
  ton_that:[
    {ten:'Ca lăng',hang_muc:'TPAX/HMTT/XCG/0027',so_id_doi_tuong:20261223023719,lh_nv:'VCX_MAIN',muc_do:'TPAX/MĐTT/04',muc_do_ten:'Xước',thay_the_sc:'S',thay_the_sc_ten:'Sửa chữa',chinh_hang:'K',chinh_hang_ten:'Không chính hãng',gia_duyet:400000,gia_duyet_dx:400000,gia_giam_dinh:0,tien_giam_gia:40000,so_luong:1},
    {ten:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',so_id_doi_tuong:20261223023719,lh_nv:'VCX_MAIN',muc_do:'TPAX/MĐTT/04',muc_do_ten:'Xước',thay_the_sc:'T',thay_the_sc_ten:'Thay thế',chinh_hang:'C',chinh_hang_ten:'Chính hãng',gia_duyet:700000,gia_duyet_dx:750000,gia_giam_dinh:0,tien_giam_gia:70000,so_luong:1}
  ]},over||{});

test('9 giấy tờ bắt buộc theo đúng danh sách extension, mặt sau gộp chung',()=>{
  assert.deepEqual(R.REQ.map(q=>q.l),['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định']);
  const ds=R.docs(rec());
  assert.ok(ds.every(d=>d.have));
  assert.equal(ds.find(d=>d.k==='gplx').rows.length,2);
  assert.ok(R.notesFor('gplx').includes('Chưa có bằng lái VNeID'));
});

test('giấy tờ chưa bổ sung báo "Chưa có", hợp lệ/không hợp lệ theo TPAX và theo đánh giá trên app',()=>{
  const r=rec();r.detail.ho_so_giay_to=r.detail.ho_so_giay_to.filter(x=>!/GTTL\/17$/.test(x.ma_hs)).concat([doc('17','C')]);
  r.detail.ho_so_giay_to.find(x=>x.ma_hs==='TPAX/GTTL/19').hop_le='0';
  let ds=R.docs(r);
  assert.equal(ds.find(d=>d.k==='tem').state,'miss');
  assert.equal(ds.find(d=>d.k==='bg').state,'bad');
  assert.equal(ds.find(d=>d.k==='gplx').state,'have');
  const rv={docs:{gplx:{st:'bad',note:'Chưa có bằng lái VNeID'},bg:{st:'ok'}}};
  ds=R.docs(r,rv);
  assert.equal(ds.find(d=>d.k==='gplx').state,'bad');
  assert.equal(ds.find(d=>d.k==='bg').state,'ok');
  const rows=R.reviewRows(r,rv);
  assert.deepEqual(rows.map(x=>[x.k,x.hop_le,x.ghi_chu]),[['gplx',0,'Chưa có bằng lái VNeID'],['bg',1,'']]);
  assert.equal(rows[0].ma,'TPAX/GTTL/03');
  /* giấy tờ chưa có thì không gửi đánh giá */
  assert.equal(R.reviewRows(r,{docs:{tem:{st:'ok'}}}).length,0);
});

test('kiểm tra: hồ sơ đủ thì không có lỗi; GPLX / đăng kiểm hết hạn, ngoài hiệu lực bảo hiểm bị báo',()=>{
  assert.deepEqual(R.checks(rec()).filter(x=>x.lv==='bad'),[]);
  const r=rec();Object.assign(r.detail.ho_so,{thoi_han_gplx:'01/01/2015 - 01/01/2025',thoi_han_dangkiem:'13/07/2025 - 12/12/2026',hieu_luc:'14:11 20/12/2026 - 14:11 20/12/2027'});
  const bad=R.checks(r).filter(x=>x.lv==='bad').map(x=>x.t);
  assert.ok(bad.some(t=>/GPLX hết hạn 01\/01\/2025/.test(t)),bad.join('|'));
  assert.ok(bad.some(t=>/Đăng kiểm hết hạn 12\/12\/2026/.test(t)));
  assert.ok(bad.some(t=>/ngoài hiệu lực bảo hiểm/.test(t)));
});

test('kiểm tra: thiếu số GPLX, số đăng kiểm, hạng mục chưa xác định / chưa có',()=>{
  const r=rec();delete r.detail.ho_so.gplx_so;delete r.detail.ho_so.dangkiem_so;r.ton_that[0].muc_do_ten='Chưa xác định';
  const c=R.checks(r);
  assert.ok(c.some(x=>x.lv==='bad'&&/chưa có số GPLX/.test(x.t)));
  assert.ok(c.some(x=>x.lv==='bad'&&/số đăng kiểm/.test(x.t)));
  assert.ok(c.some(x=>x.g==='tt'&&/Ca lăng: mức độ/.test(x.t)));
  assert.ok(R.checks(rec({ton_that:[]})).some(x=>/Chưa có hạng mục/.test(x.t)));
  assert.ok(R.checks(rec({detail:null})).some(x=>/Chưa có chi tiết/.test(x.t)));
});

test('duyệt giá: tổng, giảm giá, đếm nơi sửa; gán hàng loạt chỉ gửi dòng đang khác',()=>{
  const p=R.price(rec());
  assert.equal(p.total.duyet,1100000);assert.equal(p.total.giam,110000);assert.equal(p.total.sau,990000);
  assert.deepEqual(p.ch,{C:1,K:1});
  const rows=R.bulkPlan(rec(),'C');
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0],{hang_muc:'TPAX/HMTT/XCG/0027',so_id_doi_tuong:'20261223023719',lh_nv:'VCX_MAIN',patch:{chinh_hang:'C'},before:{chinh_hang:'K'}});
  assert.equal(R.bulkPlan(rec(),'X').length,0);
});

test('khung duyệt giá: khấu hao chỉ áp phụ tùng thay mới, chỉ gửi dòng đã sửa',()=>{
  const q=R.quote({at:'2026-12-22T04:00:00Z',src:'TPAX',lines:[
    {stt:1,ten_bg:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',ten_hm:'Cản trước',loai_ten:'Phụ tùng',thay_the_sc:'T',so_luong:1,tien_bg:2000000,gia_duyet:1800000,khau_hao_pt:0},
    {stt:2,ten_bg:'Sơn cản',loai_ten:'Sơn',so_luong:1,tien_bg:500000,gia_duyet:450000}]});
  assert.equal(q.lines.length,2);
  assert.equal(q.lines[0].khOn,true);assert.equal(q.lines[1].khOn,false);
  assert.equal(R.afterKh(q.lines[0],20),1440000);
  assert.equal(R.afterKh(q.lines[1],20),450000);
  assert.deepEqual(R.quoteDiff(q,{'1':20,'2':0}),[{id:'1',stt:1,ten_bg:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',khau_hao_pt:20}]);
  assert.deepEqual(R.quoteDiff(q,{'1':150}).map(x=>x.khau_hao_pt),[100]);
  assert.equal(R.quote(null),null);
});

test('tin Zalo gom giấy tờ thiếu và chưa hợp lệ kèm ghi chú; link Zalo theo SĐT người trình',()=>{
  const r=rec();r.detail.ho_so_giay_to=r.detail.ho_so_giay_to.filter(x=>!/GTTL\/06$/.test(x.ma_hs));
  const m=R.zaloMsg(r,{docs:{gplx:{st:'bad',note:'Chưa có bằng lái VNeID'}}});
  assert.match(m,/^Hồ sơ 93C15668 \(TPAX\/XCG-01\/2026\/0007884\) - Gara Quang Minh/);
  assert.match(m,/Còn thiếu:\n- Giấy chứng nhận bảo hiểm/);
  assert.match(m,/Chưa hợp lệ:\n- Bằng lái xe: Chưa có bằng lái VNeID/);
  assert.match(R.zaloMsg(rec()),/Giấy tờ đã đủ và hợp lệ/);
  assert.equal(R.zaloLink('0961 532 432'),'https://zalo.me/0961532432');
  assert.equal(R.zaloLink('+84961532432'),'https://zalo.me/0961532432');
  assert.equal(R.zaloLink('abc'),'');
  assert.match(R.submitterMsg(rec()),/Chào Huỳnh Văn Phúc,\nHồ sơ 93C15668 .* đã được duyệt với số tiền 990\.000 đ\./);
});

test('Hoàn tất: cảnh báo khi còn giấy tờ chưa hợp lệ; giai đoạn gửi bảo lãnh',()=>{
  assert.equal(R.gate(rec()).ok,true);
  const g=R.gate(rec(),{docs:{bg:{st:'bad'}}});
  assert.equal(g.ok,false);assert.deepEqual(g.warn,['Báo giá chưa hợp lệ']);
  assert.equal(R.APPROVE_TEXT,'Đồng ý phê duyệt');
  assert.equal(R.stage(rec({trang_thai:'Đã duyệt bảo lãnh',ma_trang_thai:'TPAX/TTHS/11'})).guarantee,true);
  assert.equal(R.stage(rec()).guarantee,false);
  assert.equal(R.stage(rec({trang_thai:'HSBT hủy',ma_trang_thai:'TPAX/TTHS/17'})).closed,true);
});

test('quá trình xử lý, thụ hưởng, giấy tờ khác',()=>{
  assert.deepEqual(R.timeline(rec())[0],{nd:'Duyệt bồi thường: 4,805,000',ten:'Hồ Quang Huy',ngay:'18/12/2026 14:55'});
  assert.equal(R.payees(rec())[0].pttt,'Chuyển khoản');
  assert.deepEqual(R.otherDocs(rec()).map(x=>x.ten),['Thanh lý hợp đồng']);
});

test('app: tab Duyệt, nạp file, lệnh mới có trong migration',()=>{
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'mobile.html'),'utf8');
  const i=html.indexOf('tasco-tpax-review.js?v='),j=html.indexOf('tasco-tpax-claims.js?v=');
  assert.ok(i>0&&i<j);
  const js=fs.readFileSync(path.join(root,'tasco-tpax-claims.js'),'utf8');
  assert.ok(js.includes("['duyet','Duyệt']")&&js.includes('data-dp="duyet"')&&js.includes('if(rvHandle(e))return;'));
  for(const k of R.KINDS)assert.ok(js.includes("'"+k+"'"),k);
  const mig=fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>/review/.test(f)).map(f=>fs.readFileSync(path.join(root,'supabase/migrations',f),'utf8')).join('\n');
  for(const k of R.KINDS.concat(['tt_photo','photos_cloud','doc_upload']))assert.ok(mig.includes("'"+k+"'"),k);
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  assert.ok(sw.includes('./tasco-tpax-review.js?v='));
});
