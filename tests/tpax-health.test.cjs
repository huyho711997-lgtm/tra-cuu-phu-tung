'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {check}=require('../tasco-tpax-health.js');
const now=Date.parse('2026-12-26T07:00:00Z'),at=m=>new Date(now-m*60000).toISOString();
const dev={id:'a',tpax_open:true,last_seen:at(1)};
const job=(kind,status,result,m)=>({kind,status,result,created_at:at(m)});
const keys=(o)=>check({devices:[dev],relay:'a',jobs:[],...o},now).map(x=>x.k);

test('máy ổn thì không cảnh báo', ()=>assert.deepEqual(keys({}),[]));
test('mất kết nối và chưa mở TPAX', ()=>{
  assert.deepEqual(keys({devices:[{...dev,last_seen:at(11)}]}),['off']);
  assert.deepEqual(keys({devices:[]}),['off']);
  assert.deepEqual(keys({devices:[{...dev,tpax_open:false}]}),['tab']);
});
test('hết phiên và ERP theo lệnh gần nhất, lệnh sau chạy được thì tắt', ()=>{
  const s=job('contract_pdf','error','Phiên đăng nhập TPAX trên máy trung gian đã hết. (mã 428)',10),e=job('erp_photos','error','Không kết nối được ERP từ máy trung gian.',8);
  assert.deepEqual(keys({jobs:[e,s]}),['session','erp']);
  assert.deepEqual(keys({jobs:[job('dg_load','done','ok',2),job('erp_photos','done','{}',3),e,s]}),[]);
  assert.deepEqual(keys({jobs:[job('erp_photos','done','{}',2),s]}),['session'],'ERP chạy được không chứng tỏ phiên TPAX còn');
  assert.deepEqual(keys({jobs:[job('dg_load','error','Không xác định được phương án duyệt',2),s]}),['session'],'lỗi khác không che lỗi phiên');
  assert.deepEqual(keys({jobs:[job('dg_load','error','… (mã 428)',7*60)]}),[],'lỗi cũ quá 6 giờ thì bỏ');
});

test('đã đăng nhập lại: đồng bộ TPAX chạy được sau lúc lỗi thì tắt cảnh báo phiên', ()=>{
  const s=job('contract_pdf','error','… (mã 428)',260);
  assert.deepEqual(keys({jobs:[job('photos_list','done','{"scope":"zone"}',1),s]}),[]);
  assert.deepEqual(keys({jobs:[s],syncAt:at(2)}),[]);
  assert.deepEqual(keys({jobs:[s],syncAt:at(300)}),['session'],'đồng bộ trước lúc lỗi không tính');
});
