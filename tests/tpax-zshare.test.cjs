const test=require('node:test'),assert=require('node:assert');
const Z=require('../tasco-tpax-zshare.js');

test('tên tệp bỏ ký tự cấm, không trùng, đúng đuôi',()=>{
  const used=new Set();
  assert.strictEqual(Z.fileName('47A-000.00','Cản/trước',"jpg",used),'47A-000.00 - Cản trước.jpg');
  assert.strictEqual(Z.fileName('47A-000.00','Cản/trước','jpg',used),'47A-000.00 - Cản trước (2).jpg');
  assert.strictEqual(Z.fileName('','','pdf',used),'Tep.pdf');
  assert.strictEqual(Z.fileName('','Bảo lãnh.pdf','pdf',used),'Bảo lãnh.pdf');
});
test('lời nhắn chỉ ghi đã duyệt và số tiền khi có căn cứ',()=>{
  assert.ok(!/duyệt/.test(Z.message({plate:'47A',so:'S1',approved:false,amount:5000})));
  assert.ok(/đã được duyệt\./.test(Z.message({plate:'47A',so:'S1',approved:true,amount:0})));
  assert.ok(/12\.500\.000 đ/.test(Z.message({plate:'47A',so:'S1',approved:true,amount:12500000})));
});
test('chia sẻ web: báo không hỗ trợ / huỷ / thành công',async()=>{
  const nav=globalThis.navigator;
  const set=v=>Object.defineProperty(globalThis,'navigator',{value:v,configurable:true});
  try{
    set({canShare:()=>false});assert.strictEqual(await Z.share([1]),'unsupported');
    set({canShare:()=>true,share:async()=>{const e=new Error('x');e.name='AbortError';throw e;}});assert.strictEqual(await Z.share([1]),'cancelled');
    set({canShare:()=>true,share:async()=>{}});assert.strictEqual(await Z.share([1]),'ok');
  }finally{set(nav);}
});
test('b401: sheet Gửi Zalo cùng cỡ chữ với app, ô lời nhắn vẫn 16px để iPhone không phóng to',()=>{
  const fs=require('fs'),path=require('path');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  const js=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-zshare.js'),'utf8');
  const rule=sel=>{const i=css.indexOf(sel+'{');assert.ok(i>=0,'thiếu '+sel);return css.slice(i,css.indexOf('}',i));};
  const ta=rule('.tp-zq .tp-zq-msg textarea');
  assert.match(ta,/font:500 16px\//,'chữ thật 16px');
  assert.match(ta,/transform:scale\(var\(--s\)\)/);
  assert.match(ta,/width:calc\(100% \/ var\(--s\)\)/,'bù chiều rộng khi thu nhỏ');
  assert.match(rule('.tp-zq-msg'),/--s:\.875/,'nhìn bằng 14px');
  assert.ok(!/\.tp-zq textarea\{[^}]*font-size:16px;line-height:1\.5/.test(css),'bỏ kiểu cũ');
  assert.match(js,/<div class="tp-zq-msg"><textarea id="tpZqMsg"/);
  assert.match(js,/data-zq-clear'\+\(n\?'':' disabled'\)\+'>'\+IC\.clear\+'Bỏ chọn/,'nút Bỏ chọn có icon');
  assert.match(js,/<i class="tp-btd-pdf" aria-hidden="true">PDF<\/i>/,'icon PDF ở danh sách giống tab Tài liệu bồi thường');
  assert.match(js,/class="tp-pdf-tile tp-zq-pdf"/,'tệp gửi kèm dùng ô PDF chung của app');
  assert.ok(!/IC\.pdf/.test(js),'bỏ icon PDF riêng');
  assert.ok(!/<textarea class="tp-in"/.test(js),'không dùng .tp-in (15px, đậm 600)');
  const btn=rule('.tp-zq .tp-zq-f .dt-btn');
  assert.match(btn,/min-height:44px/);assert.match(btn,/font-size:13px/);
  for(const s of ['html.dark .tp-zq','html.dark .tp-zq-brand'])assert.ok(css.includes(s+'{'),'thiếu giao diện tối '+s);
  assert.match(rule('.tp-zq-doc'),/background:var\(--ws-surface/,'thẻ tài liệu theo màu nền app, không trắng cứng');
});
test('b401: mọi dấu PDF trong màn hồ sơ dùng chung một kiểu',()=>{
  const fs=require('fs'),path=require('path');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  const js=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  assert.match(css,/\.tp-pdf-mk,\.tp-pdf-tile>i:not\(\.tp-pq-i\)\{[^}]*background:#f6e3e1;color:#a3332a/,'cùng màu với .tp-btd-pdf');
  assert.match(css,/html\.dark \.tp-pdf-mk,html\.dark \.tp-pdf-tile>i:not\(\.tp-pq-i\)\{background:#4b2e31;color:#ffb1aa\}/);
  assert.ok(!/\?'PDF':'VIDEO'/.test(js)&&!/\?'PDF':'TỆP'/.test(js),'tệp đính kèm và lưới tài liệu không còn chữ PDF trơn');
  assert.equal((js.match(/<i class="tp-pdf-mk">PDF<\/i>/g)||[]).length,2);
});
