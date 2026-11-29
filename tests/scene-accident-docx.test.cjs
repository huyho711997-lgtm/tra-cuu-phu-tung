const assert=require('node:assert/strict');
const A=require('../scene-accident-docx.js');
const full=A.documentXml({tnLapGio:'09:15',tnLapNgay:'12/11/2026',tnChuXe:'NGUYỄN VĂN A',tnXeA:'47A-123.45',tnXeB:'47C-678.90',tnDienBien:'Xe A lùi va quẹt\nHai xe dừng lại',tnGiaiQuyet:'Bên A bồi thường 5.000.000 đồng.'});
for(const x of ['BIÊN BẢN TAI NẠN','09 giờ 15 phút, ngày 12/11/2026','NGUYỄN VĂN A','47A-123.45','47C-678.90','Hai xe dừng lại','Bên A bồi thường 5.000.000 đồng.','Người lập biên bản'])assert.ok(full.includes(x),x);
const blank=A.documentXml({});assert.ok(blank.includes('...... giờ ...... phút')&&blank.includes('.....'));
assert.ok(A.documentXml({tnDienBien:'a & <b>'}).includes('a &amp; &lt;b&gt;'));
console.log('scene-accident-docx ok');
