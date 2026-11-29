const assert=require('node:assert/strict');
const A=require('../scene-accident-docx.js');
const full=A.documentXml({tnLapGio:'09:15',tnLapNgay:'12/11/2026',tnChuXe:'NGUYỄN VĂN A',tnXeA:'47A-123.45',tnXeB:'47C-678.90',tnDienBien:'Xe A lùi va quẹt\nHai xe dừng lại',tnGiaiQuyet:'Bên A bồi thường 5.000.000 đồng.'});
for(const x of ['BIÊN BẢN TAI NẠN','09 giờ 15 phút, ngày 12/11/2026','NGUYỄN VĂN A','47A-123.45','47C-678.90','Hai xe dừng lại','Bên A bồi thường 5.000.000 đồng.','Người lập biên bản'])assert.ok(full.includes(x),x);
const rel=A.documentXml({tnRel:[{name:'Y PHEN NIÊ',role:'Chủ phương tiện biển số 47H16146'},{name:'B',role:''},{name:'C',role:'Lái xe'}]});for(const x of ['3. Đại diện Bên liên quan (Ông/Bà): Y PHEN NIÊ','4. Đại diện Bên liên quan (Ông/Bà): B','5. Đại diện Bên liên quan (Ông/Bà): C  Chức vụ: Lái xe'])assert.ok(rel.includes(x),x);
assert.ok(A.documentXml({tnChuXe:'X',tnChuXeCv:'Lái xe'}).includes('X  Chức vụ: Lái xe'));
{const q=A.documentXml({tnXetNghiem:true,tnBhBoiThuong:true,tnGiaiQuyet:'X'});assert.ok(q.includes('trong vòng 06 (sáu) giờ')&&q.includes('năm sản xuất của tài sản bên thứ ba'));const o=A.documentXml({tnXetNghiem:true});assert.ok(o.includes('xét nghiệm')&&!o.includes('năm sản xuất'));}
{const h=A.documentXml({tnRel:[{name:'Y',role:''},{name:'',role:''}]});assert.ok(h.includes('3. Đại diện Bên liên quan (Ông/Bà): Y')&&!h.includes('Chức vụ: ...')&&!h.includes('4. Đại diện Bên liên quan'));assert.ok(!A.documentXml({}).includes('Đại diện Bên liên quan'));}
const blank=A.documentXml({});assert.ok(blank.includes('...... giờ ...... phút')&&blank.includes('.....'));
assert.ok(A.documentXml({tnDienBien:'a & <b>'}).includes('a &amp; &lt;b&gt;'));
console.log('scene-accident-docx ok');
