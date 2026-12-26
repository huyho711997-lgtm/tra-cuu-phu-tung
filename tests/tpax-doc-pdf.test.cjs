'use strict';
/* b296: PDF hệ thống xem trong trình xem ảnh và được AI soát */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
const part=src.slice(src.indexOf('  const PDF_K='),src.indexOf('  function gcnOpen(type'));
const make=()=>{
  const F={pdfImages:async()=>({pages:['data:a','data:b'],total:3})},toasts=[];
  const api=new Function('REQ','root','openSo','tpToast',part+';return {pdfRender,pdfItems};')([{k:'tb',l:'Thông báo tai nạn'}],{TascoForms:F},'S',t=>toasts.push(t));
  return {...api,toasts};
};
test('b296: mỗi trang PDF thành một ảnh của đúng loại giấy tờ, báo khi bị cắt bớt trang',async()=>{
  const a=make(),items=await a.pdfRender('S','tb',[{buffer:new ArrayBuffer(4)}]);
  assert.deepEqual(items.map(x=>x.bt),['pdf-tb-0-0','pdf-tb-0-1']);
  assert.equal(items[0].id,'tpax-pdf-tb-0-0');assert.equal(items[0].docK,'tb');assert.equal(items[0].title,'Thông báo tai nạn · trang 1/3');
  assert.equal(a.pdfItems('S','tb').length,2);assert.equal(a.pdfItems('S','bb').length,0);assert.equal(a.toasts.length,1);
});
test('b296: hồ sơ khác đang mở thì không giữ trang; đăng xuất / đóng màn hình xóa trang đã dựng',async()=>{
  const a=make();assert.deepEqual(await a.pdfRender('X','tb',[{buffer:new ArrayBuffer(4)}]),[]);assert.equal(a.pdfItems('X','tb').length,0);
  assert.equal(src.split('pdfPg.clear()').length-1,2);
});
test('b296: AI soát đọc cả trang PDF; trang PDF không gọi tải ảnh TPAX, không lưu hướng xoay',()=>{
  assert.ok(src.includes('all=pages.concat(photos)'));assert.ok(src.includes('x.pdf?x.url:'));
  assert.ok(src.includes('if(!it.pdf)phDirSet'));assert.ok(src.includes('pill.hidden=!!it.pdf'));
  assert.ok(html.includes('preparePrivatePdf,pdfImages,'));
});
