const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
global.window=global;require('../tasco-cpgd.js');const C=global.TascoCpgd;
test('b478: máy tính thù lao đúng bảng giá TPAX',()=>{
  let r=C.calc({km:4.1,khung:'CN_LE',pt:'CA_NHAN',dia:'THONG_THUONG',tay:{}});
  assert.equal(r.total,300000);assert.equal(r.rows.DI_LAI,0);                       // phiếu mẫu 0000179
  r=C.calc({km:30,khung:'TRONG_GIO',pt:'CA_NHAN',dia:'THONG_THUONG',tay:{}});assert.equal(r.rows.THU_LAO,100000);assert.equal(r.rows.DI_LAI,0);
  r=C.calc({km:30.5,khung:'TRONG_GIO',pt:'CA_NHAN',dia:'THONG_THUONG',tay:{}});assert.equal(r.rows.THU_LAO,200000);assert.equal(r.rows.DI_LAI,30.5*2*4000);
  r=C.calc({km:100,khung:'NGOAI_GIO',pt:'CA_NHAN',dia:'CAO_TOC',tay:{}});assert.equal(r.rows.THU_LAO,400000);assert.equal(r.rows.DI_LAI,100*2*3000);
  r=C.calc({km:100.5,khung:'CN_LE',pt:'CA_NHAN',dia:'DAC_THU',tay:{}});assert.equal(r.rows.THU_LAO,1000000);
  r=C.calc({km:20,khung:'TRONG_GIO',pt:'CA_NHAN',dia:'CAO_TOC',tay:{}});assert.equal(r.rows.DI_LAI,160000);   // đường không thông thường vẫn tính đi lại
});
test('b478: phương tiện khác nhập tay, tổng cộng đủ 5 dòng, không nhận số âm / sai',()=>{
  const r=C.calc({km:50,khung:'TRONG_GIO',pt:'TAXI',dia:'THONG_THUONG',tay:{DI_LAI:300000,CONG_TAC:50000,LUU_TRU:-5,KHAC:1000}});
  assert.equal(r.rows.DI_LAI,300000);assert.equal(r.rows.LUU_TRU,0);assert.equal(r.total,200000+300000+50000+1000);
  assert.equal(C.calc({km:0,khung:'TRONG_GIO',pt:'TAXI',dia:'THONG_THUONG',tay:{}}).ok,false);
  assert.equal(C.calc({km:5000,khung:'TRONG_GIO',pt:'TAXI',dia:'THONG_THUONG',tay:{}}).ok,false);
});
test('b478: dùng đơn giá thật do máy trung gian đọc khi có',()=>{
  const dg=[{loai:'THU_LAO',khung_gio:'TRONG_GIO',km_tu:0,km_den:null,so_tien:123000}];
  assert.equal(C.calc({km:10,khung:'TRONG_GIO',pt:'TAXI',dia:'CAO_TOC',tay:{}},dg).rows.THU_LAO,123000);
});
test('b478: nhãn trạng thái theo tiến trình thanh toán',()=>{
  assert.equal(C.label({ma_trang_thai:'NHAP'}).t,'Nháp');assert.equal(C.label({ma_trang_thai:'DANG_TRINH'}).t,'Đang trình');assert.equal(C.label({ma_trang_thai:'DA_DUYET'}).t,'Đã duyệt');
  assert.equal(C.label({ma_trang_thai:'DA_DUYET',dntt:[{trang_thai:'PENDING_REVIEW'}]}).t,'Chờ thanh toán');
  assert.equal(C.label({ma_trang_thai:'DA_CHUYEN_TT',dntt:[{tt_tasco:'SENT'}]}).t,'Đã gửi TASCO');
  assert.equal(C.label({ma_trang_thai:'DA_CHUYEN_TT',dntt:[{trang_thai:'COMPLETED'}]}).t,'Hoàn thành');assert.equal(C.label({ma_trang_thai:'DA_HUY'}).t,'Đã hủy');
});
test('b478: nối vào app, chỉ admin, không có thao tác duyệt / thanh toán',()=>{
  const h=R('mobile.html'),js=R('tasco-cpgd.js');
  assert.match(h,/tasco-cpgd\.css\?v=484-sua-khoang-cach/);assert.match(h,/tasco-cpgd\.js\?v=484-sua-khoang-cach/);assert.ok(h.includes('window.TascoCpgd?.configure({client:()=>supabase})'));
  assert.match(h,/data-admin-only hidden onclick="TascoCpgd&&TascoCpgd\.open\(\)"/);assert.ok(R('sw.js').includes('tasco-cpgd.js?v=484-sua-khoang-cach')&&R('sw.js').includes("'v537'"));
  assert.ok(js.includes('F.isAdmin()'));assert.ok(!/cp_approve|chuyen_tt|resendTasco|Dong_y_duyet|giveBack/.test(js));
  assert.ok(js.includes('expect:k.total')&&js.includes('expect:Math.round(r.tien_dx)'));assert.ok(!/\bsc-|\bqt-/.test(js+R('tasco-cpgd.css')));
});
test('b478: migration giữ đủ loại lệnh cũ và chỉ admin đọc ghi bảng phiếu',()=>{
  const m=R('supabase/migrations/20270102170000_tpax_cpgd.sql');
  for(const k of ['accident_edit','video','case_cancel','soat_lv2','cp_load','cp_save','cp_submit'])assert.ok(m.includes("'"+k+"'"));
  assert.equal((m.split('array[')[1].match(/'[a-z_]+'/g)||[]).length,44);assert.ok(!/create policy tpax_cpgd_\w+ on public.tpax_cpgd for delete/i.test(m));assert.ok(m.includes('is_admin()'));
});
