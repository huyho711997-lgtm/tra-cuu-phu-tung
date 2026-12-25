'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../tasco-tpax-cmp.js'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('nhớ ảnh cấp đơn đang xem; chưa chọn thì lấy ảnh đơn của hồ sơ',()=>{
  const list=[{url:'a',cur:false},{url:'b',cur:true},{url:'c',cur:true}];
  assert.equal(C.pickIndex(list,'HS1'),1);
  C.state().pick.HS1='c';assert.equal(C.pickIndex(list,'HS1'),2);
  assert.equal(C.pickIndex(list,'HS2'),1);assert.equal(C.pickIndex([{url:'z'}],'HS1'),0);
});
test('trình xem ảnh hồ sơ gắn chia đôi và hiệu ứng làm rõ, nạp module trước claims',()=>{
  const js=read('tasco-tpax-claims.js'),html=read('mobile.html');
  assert.match(js,/TascoTpaxCmp\?\.attach\(ov,/);assert.match(js,/cmp\?\.busy\(/);
  assert.ok(html.indexOf('tasco-tpax-cmp.js')<html.indexOf('tasco-tpax-claims.js?'));
});
