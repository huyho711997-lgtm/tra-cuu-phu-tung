'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../tasco-tpax-reserve.js');
const it=(gia,giam=0)=>({ten:'Cản trước',gia_duyet:gia,tien_giam_gia:giam});
test('b379 có giá đủ: thiếu, phù hợp, cao',()=>{
  const c={du_phong:535000,so_tien:18155200,ton_that:[it(18655200)]};
  const r=R.classify(c);assert.equal(r.state,'thieu');assert.equal(r.basis,'gia');assert.equal(r.suggest,18155200);
  assert.equal(R.classify({du_phong:9e6,so_tien:4e6,ton_that:[it(10e6)]}).state,'ok');
  assert.equal(R.classify({du_phong:30e6,so_tien:4e6,ton_that:[it(10e6)]}).state,'cao');
});
test('b379 giá mới nhập một phần: không kết luận là cao, gợi ý không thấp hơn ước tổn thất',()=>{
  assert.equal(R.classify({du_phong:30e6,so_tien:4e6,ton_that:[it(10e6),{ten:'x'}]}).state,'chua');
  const r=R.classify({du_phong:1e6,so_tien:28e6,ton_that:[it(10e6),{ten:'x'}]});assert.equal(r.state,'thieu');assert.equal(r.suggest,28e6);
});
test('b379 chỉ có ước tổn thất: bằng nhau là chưa đủ căn cứ, 200tr so với 3tr là cao bất thường và không tự gợi ý hạ',()=>{
  assert.equal(R.classify({du_phong:5e6,so_tien:5e6}).state,'chua');
  assert.equal(R.classify({du_phong:null,so_tien:5e6}).dp,5e6);
  const r=R.classify({du_phong:2e8,so_tien:3e6});assert.equal(r.state,'cao');assert.equal(r.suggest,0);
});
test('b379 AI tin cậy thấp không đổi kết luận; tin cậy vừa thì dùng làm căn cứ',()=>{
  const c={du_phong:4e6,so_tien:4e6};
  assert.equal(R.classify(c,{ai:{val:20e6,conf:'thấp'}}).state,'chua');
  const r=R.classify(c,{ai:{val:20e6,conf:'vừa'}});assert.equal(r.state,'thieu');assert.equal(r.basis,'ai');
});
test('b379 AI: không ảnh thì không "cao", chưa có hạng mục thì "thấp", bỏ dòng lạ',()=>{
  const got=R.aiParse('```json\n[{"id":"HS1","tien":5000000,"tin_cay":"cao","ly_do":"a"},{"id":"HS2","tien":1,"tin_cay":"cao"},{"id":"HS9","tien":3}]\n```',[{id:'HS1',items:3,photos:0,sig:'a'},{id:'HS2',items:0,photos:0,sig:'b'}]);
  assert.equal(got.size,2);assert.equal(got.get('HS1').conf,'vừa');assert.equal(got.get('HS2').conf,'thấp');
  assert.throws(()=>R.aiParse('không rõ',[]));
});
test('b379 lịch sử dự phòng: đếm số lần dự phòng lại theo từng loại hình',()=>{
  assert.equal(R.history({}),null);
  const h=R.history({du_phong_ls:[{bt:2,lh_nv:'A',tien:9,ngay_dp:20261210},{bt:1,lh_nv:'A',tien:5,ngay_dp:20261201},{bt:3,lh_nv:'B',tien:1}]});
  assert.equal(h.again,1);assert.equal(h.rows[0].day,'01/12/2026');assert.equal(R.againText(h),'Đã đổi số dự phòng 1 lần');
  const same=R.history({du_phong_ls:[{bt:1,lh_nv:'A',tien:5,ngay_dp:'01/12/2026'},{bt:2,lh_nv:'A',tien:5,ngay_dp:'08/12/2026'}]});
  assert.equal(same.again,0);assert.equal(same.rows[1].day,'08/12/2026');
});
test('b379 app nạp module rà soát và có nút vào',()=>{
  const fs=require('fs'),p=require('path').join(__dirname,'..');
  assert.match(fs.readFileSync(p+'/mobile.html','utf8'),/tasco-tpax-reserve\.js\?v=.*\n<script src="tasco-tpax-claims\.js/);
  assert.match(fs.readFileSync(p+'/tasco-tpax-claims.js','utf8'),/data-rs-open/);
});
test('b380 Kho giá là mức sàn: thấp hơn là thiếu; khớp đa số và không quá gấp đôi là phù hợp',()=>{
  const c={du_phong:5e6,so_tien:5e6,ho_so:{hang_xe_ten:'Mazda',hieu_xe_ten:'3',nam_sx:'2017'},ton_that:[{ten:'Cản trước',thay_the_sc:'T',so_luong:'2'},{ten:'Bộ Pin',thay_the_sc:'T'},{ten:'Cốp sau',thay_the_sc:'S'}]};
  assert.deepEqual(R.khoQuery(c),{p_hang:'MAZDA',p_hieu:'3',p_nam:2017,p_names:['cản trước','bộ pin']});
  const k=R.khoSum(c,[{name:'cản trước',price:10e6}]);assert.equal(k.sum,20e6);assert.equal(k.matched,1);assert.deepEqual(k.major,['Bộ Pin']);
  const r=R.classify(c,{kho:k});assert.equal(r.state,'thieu');assert.equal(r.basis,'kho');assert.equal(r.suggest,20e6);
  const full={sum:127e6,thay:49,matched:35};
  assert.equal(R.classify({du_phong:2e8,so_tien:6e6},{kho:full}).state,'ok');
  assert.equal(R.classify({du_phong:2e8,so_tien:6e6},{kho:{sum:1e6,thay:4,matched:1}}).state,'chua');
  assert.equal(R.classify({du_phong:2e8,so_tien:6e6},{kho:full,ai:{val:5e6,conf:'vừa'}}).basis,'kho');
  assert.match(R.aiText(c,'',k),/Cản trước thay thế x2 \(kho: 10000000\)/);
});
test('b380 còn thay cụm lớn chưa có giá thì không cảnh báo dự phòng cao',()=>{
  const r=R.classify({du_phong:2e8,so_tien:3e6,ton_that:[{ten:'Bộ Pin',thay_the_sc:'T'}]});
  assert.equal(r.state,'chua');assert.deepEqual(r.big,['Bộ Pin']);
  assert.equal(R.classify({du_phong:2e8,so_tien:3e6,ton_that:[{ten:'Nắp che động cơ',thay_the_sc:'T'}]}).state,'cao');
});
