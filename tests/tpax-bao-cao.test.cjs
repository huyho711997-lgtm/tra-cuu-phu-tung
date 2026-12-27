const test=require('node:test'),assert=require('node:assert/strict'),M=require('../tasco-tpax-mail.js');
test('mức phân cấp theo các ngưỡng 50/100/200/300 triệu (phải vượt, không tính bằng)',()=>{assert.deepEqual([0,50e6,50e6+1,100e6+1,215e6,300e6+1,'',null].map(M.level),[0,0,1,2,3,4,0,0]);});
test('bản nháp lấy đúng dữ liệu hồ sơ và đánh dấu mục còn thiếu',()=>{
  const d=M.reportData({so_hs:'HS1',bien_xe:'47A12345',so_tien:'215000000',gara:'Gara A'},{intake:{ngayVTT:'20/12/2026 16:05',diaDiemVTT:'QL26'},tb:{gplxSo:'66',gplxHang:'C'}});
  assert.equal(d.amount,'215.000.000 đồng');assert.equal(d.gplx,'66, hạng C');
  const b=M.reportBody(d);
  for(const s of ['I. THÔNG TIN VỤ TAI NẠN','II. CÔNG VIỆC THỰC HIỆN','III. NHẬN ĐỊNH VÀ ĐỀ XUẤT','Địa điểm xảy ra tai nạn: QL26','Người điều khiển xe: (bổ sung)'])assert.ok(b.includes(s),s);
});
test('báo cáo dài được phép, thư thường vẫn giới hạn 1500 ký tự',()=>{const m={to:'a@b.vn',subject:'x',body:'y'.repeat(3000)};assert.equal(M.check(m).at,'body');assert.ok(M.check(m,8000).mail);assert.equal(M.check({...m,body:'y'.repeat(8001)},8000).at,'body');});
