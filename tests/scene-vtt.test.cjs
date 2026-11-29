const assert=require('node:assert/strict');
const V=require('../scene-vtt.js');
{
  const parties=[{name:'Nguyễn Văn C',role:'Chủ xe',plate:'47A12345',phone:'0901234567',idNumber:'123456789012',address:'Đắk Lắk'},{name:'Trần Thị D',role:'Đại diện'}];
  const saved=V.normalizeNotice({ttRelated:parties});
  assert.equal(saved.ttRelated.length,2);assert.equal(saved.ttRelated[0].name,parties[0].name);assert.equal(saved.ttRelated[1].role,'Đại diện');
  assert.deepEqual(V.normalizeNotice(JSON.parse(JSON.stringify(saved))).ttRelated,saved.ttRelated);
  assert.deepEqual(V.normalizeNotice({ttRelated:'invalid'}).ttRelated,[]);
}
const SAMPLE=`GĐHT:
GĐCT:

- Hiện trường: Có / BSX: 66C18821
- Địa điểm VTT: Thới Long, Cần Thơ - Phường Thới Long - Thành phố Cần Thơ
- Nguyên nhân: Xe 65A00024 va chạm
- Mô tả tổn thất: Xe KH móp cản sau bên lái Xe BT
- Ngày thông báo: 29/11/2026 10:31:08
- Ngày tổn thất: 29/11/2026 10:30:00
- Lái xe: NGUYỄN THỊ NGỌC SANG - 0836671670
- Người liên hệ: NGUYỄN THỊ NGỌC SANG - 0836671670

- VCX: Có BS01, BS02, BS03, BS08
- Hiệu lực: 17giờ 00 phút 13/11/2026 - 13/11/2027 (Số GCNBH: VCX2611/781816)
- Hãng xe: TOYOTA / Hiệu xe: VIOS 1.5G
- Đơn vị cấp đơn: Chi nhánh An Giang/Toyota An Giang/SHOWROOM
- Chủ xe: NGUYỄN THỊ NGỌC SANG - X

- TNDS: Có
- Hiệu lực: 17giờ 00 phút 13/11/2026 - 13/11/2027 (Số GCNBH: TNDS2611/079397)
- Hãng xe: TOYOTA / Hiệu xe: VIOS 1.5G
- Đơn vị cấp đơn: Chi Nhánh Bảo Hiểm Tasco Digital/VETC APP/AGENCY
- Chủ xe: NGUYỄN THỊ NGỌC SANG - 0902331143

- Mã số vụ tổn thất: VTT/XCG/2026/0000087
- Cán bộ xử lý: Xa Thị Thu Trang`;
const v=V.parseLossInfo(SAMPLE);
assert.equal(v.bienSo,'66C18821');assert.equal(v.hienTruong,'Có');assert.equal(v.gdht,'');
assert.equal(v.diaDiemVTT,'Thới Long, Cần Thơ - Phường Thới Long - Thành phố Cần Thơ');
assert.equal(v.nguyenNhan,'Xe 65A00024 va chạm');assert.equal(v.moTaTonThat,'Xe KH móp cản sau bên lái Xe BT');
assert.equal(v.ngayThongBao,'29/11/2026 10:31:08');assert.equal(v.ngayTonThat,'29/11/2026 10:30:00');
assert.equal(v.laiXe,'NGUYỄN THỊ NGỌC SANG');assert.equal(v.dienThoaiLaiXe,'0836671670');assert.equal(v.dienThoaiLienHe,'0836671670');
assert.equal(v.vcx.has,true);assert.equal(v.vcx.clauses,'BS01, BS02, BS03, BS08');
assert.equal(v.vcx.from,'17 giờ 00 phút 13/11/2026');assert.equal(v.vcx.to,'13/11/2027');assert.equal(v.vcx.soGcn,'VCX2611/781816');
assert.equal(v.vcx.hangXe,'TOYOTA');assert.equal(v.vcx.hieuXe,'VIOS 1.5G');assert.equal(v.vcx.donViCapDon,'Chi nhánh An Giang/Toyota An Giang/SHOWROOM');
assert.equal(v.vcx.chuXe,'NGUYỄN THỊ NGỌC SANG');assert.equal(v.vcx.chuXePhone,'');          // "X" = bị che số
assert.equal(v.tnds.has,true);assert.equal(v.tnds.soGcn,'TNDS2611/079397');assert.equal(v.tnds.chuXePhone,'0902331143');
assert.equal(v.maVuTonThat,'VTT/XCG/2026/0000087');assert.equal(v.canBoXuLy,'Xa Thị Thu Trang');
assert.deepEqual(V.missingOf(v),[]);assert.ok(V.isUsable(v));
// thiếu bảo hiểm / sai thứ tự / chữ thường, không dấu gạch đầu dòng
const w=V.parseLossInfo('hien truong: Khong / bsx: 51h-123.45\nvcx: Không\nngay ton that: 01/02/2026\nlai xe: Nguyen Van A');
assert.equal(w.bienSo,'51H-123.45');assert.equal(w.vcx.has,false);assert.equal(w.laiXe,'Nguyen Van A');assert.equal(w.dienThoaiLaiXe,'');
assert.ok(!V.isUsable(V.parseLossInfo('xin chào')));assert.ok(V.missingOf(V.parseLossInfo('')).length>=4);
// mặc định thông báo
const n=V.normalizeNotice(null,V.noticeDefaults(v));
assert.equal(n.chuXe,'NGUYỄN THỊ NGỌC SANG');assert.equal(n.sdtChuXe,'0902331143');assert.equal(n.bhVcx,true);assert.equal(n.bhTndsbb,true);
assert.equal(n.gcnBbSo,'TNDS2611/079397');assert.equal(n.gcnTnSo,'VCX2611/781816');assert.equal(n.ngayGio,'10 giờ 30 phút ngày 29/11/2026');
assert.equal(n.hieuLoai,'TOYOTA');assert.equal(n.tenXe,'VIOS 1.5G');assert.equal(n.gplxSo,'');
// dữ liệu đã lưu thắng mặc định; khoá lạ bị bỏ; độ dài bị cắt
const saved=V.normalizeNotice({chuXe:'Người khác',x:1,phuLuc:'a'.repeat(5000),vuCount:'hai',bhVcx:false},V.noticeDefaults(v));
assert.equal(V.normalizeNotice({}).vuCount,'mot');
assert.equal(V.normalizeNotice({vuCount:''}).vuCount,'mot');
assert.equal(V.normalizeNotice({vuCount:'nhieu',vuNhieu:'3'}).vuCount,'nhieu');
assert.equal(saved.chuXe,'Người khác');assert.equal(saved.phuLuc.length,3000);assert.equal(saved.vuCount,'hai');assert.equal(saved.bhVcx,false);assert.ok(!('x' in saved));
// OCR
const o=V.ocrToNotice('```json\n{"type":"license","license":{"name":"NGUYEN THI NGOC SANG","number":"79 1234 5678","class":"b1","validFrom":"1-2-2020","validTo":{"value":"01/02/2030"}},"inspection":{"number":""}}\n```');
assert.equal(o.fields.gplxSo,'7912345678');assert.equal(o.fields.gplxHang,'B1');assert.equal(o.fields.gplxTu,'01/02/2020');assert.equal(o.fields.gplxDen,'01/02/2030');
const o2=V.ocrToNotice('{"type":"inspection","inspection":{"number":"AB-123456","validFrom":"05/05/2026","validTo":"05/05/2027","plate":"66c-188.21","vin":"mr2 abc 123","seats":"5 chỗ","brand":"TOYOTA","model":"VIOS"},"bogus":{"a":1}}');
assert.equal(o2.fields.dkSo,'AB-123456');assert.equal(o2.fields.bienSo,'66C-188.21'.replace(/[.\-]/g,m=>m));assert.equal(o2.fields.soNguoi,'5');assert.equal(o2.fields.soKhung,'MR2ABC123');assert.ok(!('bogus' in o2.fields));
assert.throws(()=>V.ocrToNotice('không có json'));
const ch=V.applyOcr(n,{gplxSo:'123',foo:'x',laiXe:''});assert.deepEqual(ch,['gplxSo']);assert.equal(n.gplxSo,'123');
// Cảnh báo chỉ so theo ngày tai nạn, không tự kết luận về hạng hoặc giờ bảo hiểm.
const alerts=V.documentWarnings({ngayGio:'10 giờ 30 phút ngày 29/11/2026',bhVcx:true,gcnTnTu:'01/01/2027',gcnTnDen:'31/12/2027',bienSo:'47A-123.45'},
  {gplxHang:'C',gplxTu:'01/01/2020',gplxDen:'28/11/2026',dkTu:'01/01/2026',dkDen:'01/01/2027',bienSo:'47A-123.46'});
assert.ok(alerts.some(s=>s.includes('GPLX: ngày tai nạn sau')));
assert.ok(alerts.some(s=>s.includes('Bảo hiểm tự nguyện: ngày tai nạn trước')));
assert.ok(alerts.some(s=>s.includes('Hạng GPLX: đối chiếu')));
assert.ok(alerts.some(s=>s.includes('Biển số: thông tin đọc được khác')));
assert.ok(!alerts.some(s=>s.includes('Đăng kiểm: ngày tai nạn')));
assert.ok(V.documentWarnings({ngayGio:'',gplxSo:'123'},{}).some(s=>s.includes('Chưa xác định được ngày')));
assert.ok(V.documentWarnings({ngayGio:'29/11/2026',dkDen:'31/02/2026'},{}).some(s=>s.includes('không nhận dạng được')));
assert.ok(V.documentWarnings({ngayGio:'29/11/2026',dkTu:'01/01/2028',dkDen:'01/01/2027'},{}).some(s=>s.includes('ngày bắt đầu sau')));
assert.ok(!V.documentWarnings({ngayGio:'29/11/2026',dkDen:'29/11/2026'},{}).some(s=>s.includes('sau ngày hết')));
// bản in: thoát HTML và có đủ mục mẫu
const html=V.noticeHtml(V.normalizeNotice({chuXe:'<b>x</b>',phuLuc:'dòng 1\ndòng 2',dbXuocSat:true,vuCount:'mot'}),{logoUrl:'logo.png'});
assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;')&&!html.includes('<b>x</b>'));
for(const s of ['THÔNG BÁO TAI NẠN VÀ YÊU CẦU BỒI THƯỜNG','PHỤ LỤC KÊ KHAI VỤ TAI NẠN','Cơ quan Công an giải quyết','Thiệt hại về người','&#9745; Va chạm xước sát','&#9745; Một vụ','dòng 2'])assert.ok(html.includes(s),s);
console.log('scene-vtt ok');

/* Dạng phẳng: "- Khoá: giá trị", không chia khối VCX/TNDS. */
{
  const flat=require('fs').readFileSync(__dirname+'/flat-sample.txt','utf8');
  const f=V.parseLossInfo(flat);
  assert.equal(f.bienSo,'47H16146');assert.equal(f.vcx.has,true);assert.equal(f.tnds.has,false);
  assert.equal(f.vcx.hangXe,'VINFAST');assert.equal(f.vcx.hieuXe,'Limo Green');assert.match(f.vcx.donViCapDon,/Đắk Lắk/);
  assert.equal(f.ngayTonThat,'28/11/2026 12:50');assert.equal(f.maVuTonThat,'VTT/XCG/2026/0112685');
  assert.equal(f.dienThoaiLaiXe,'0945945748');assert.equal(f.gdht,'TT247-Đoàn Nguyễn Như Quỳnh');
}
