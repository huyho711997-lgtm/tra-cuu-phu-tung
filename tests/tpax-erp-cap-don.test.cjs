'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const app=require('../tasco-tpax-erp.js');
const CDN='https://file-cdn.baohiemtasco.vn/x/';
test('chỉ nhận ảnh từ kho tệp công ty, phân biệt đơn của hồ sơ và đơn cũ',()=>{
  const v={contracts:[{name:'HD/1',cur:true,files:[]},{name:'HD/0',cur:false,created:'2025-01-02',files:[{url:CDN+'a.jpg',t:'Đăng kiểm xe'},{url:'https://evil.example/b.jpg',t:'x'},{url:CDN+'c.jpg"><i>',t:'<b>'}]}]};
  assert.equal(app.items(v).length,2);
  const h=app.html({v,busy:false,err:''});
  assert.match(h,/Đơn này không có tài liệu/);assert.match(h,/Đơn cũ cùng biển số/);assert.match(h,/Tạo 02\/01\/2025/);
  assert.doesNotMatch(h,/evil\.example|<i>|<b>x/);
});
test('trạng thái chưa lấy, đang lấy, lỗi',()=>{
  assert.match(app.html({v:null,busy:false,err:''}),/Lấy tài liệu/);
  assert.match(app.html({v:null,busy:true,err:''}),/disabled/);
  assert.match(app.html({v:null,busy:false,err:'Chưa đăng nhập ERP'}),/role="alert">Chưa đăng nhập ERP/);
});
test('đơn sửa đổi bổ sung và tệp PDF hiện riêng, PDF không lọt vào trình xem ảnh',()=>{
  const v={ver:2,other:1,contracts:[{name:'HD/1',cur:true,kind:'goc',state:'modified',files:[{url:CDN+'a.jpg',t:'Đăng kiểm xe',k:'img'}]},
    {name:'HD/1-1',cur:true,kind:'sdbs',state:'approved',files:[{url:'https://s3-han02.fptcloud.com/core-insurance-2/x.pdf',t:'Giấy chứng nhận',k:'pdf',n:'x.pdf'}]}]};
  assert.equal(app.items(v).length,1);
  const h=app.html({v,busy:false,err:''});
  assert.match(h,/Sửa đổi bổ sung/);assert.match(h,/Đơn gốc/);assert.match(h,/data-cd-pdf/);assert.match(h,/· 1 tệp/);assert.match(h,/Còn 1 tệp/);
});
