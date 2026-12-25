'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const app=require('../tasco-tpax-erp.js');
const CDN='https://file-cdn.baohiemtasco.vn/x/';
test('chỉ nhận ảnh từ kho tệp công ty, phân biệt đơn của hồ sơ và đơn cũ',()=>{
  const v={contracts:[{name:'HD/1',cur:true,files:[]},{name:'HD/0',cur:false,created:'2025-01-02',files:[{url:CDN+'a.jpg',t:'Đăng kiểm xe'},{url:'https://evil.example/b.jpg',t:'x'},{url:CDN+'c.jpg"><i>',t:'<b>'}]}]};
  assert.equal(app.items(v).length,2);
  const h=app.html({v,busy:false,err:''});
  assert.match(h,/Đơn này không có ảnh/);assert.match(h,/Đơn cũ cùng biển số/);assert.match(h,/Tạo 02\/01\/2025/);
  assert.doesNotMatch(h,/evil\.example|<i>|<b>x/);
});
test('trạng thái chưa lấy, đang lấy, lỗi',()=>{
  assert.match(app.html({v:null,busy:false,err:''}),/Lấy ảnh/);
  assert.match(app.html({v:null,busy:true,err:''}),/disabled/);
  assert.match(app.html({v:null,busy:false,err:'Chưa đăng nhập ERP'}),/role="alert">Chưa đăng nhập ERP/);
});
