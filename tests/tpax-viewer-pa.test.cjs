const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const html=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
test('b156: phương án là thẻ đè góc trái ảnh, không còn ô Phương án trong khung đối chiếu',()=>{
  const info=js.slice(js.indexOf('const lineInfo=()=>{'),js.indexOf('const openLine='));
  assert.ok(info.includes("cls:l.pa==='T'?'thay':l.pa==='S'?'sua':'none'"));
  assert.ok(!info.includes("R('Phương án'"));
  assert.match(info,/return \{title:[^]*badge,/);
});
test('b156: trình xem vẽ thẻ từ docInfo().badge, màu như thẻ phương án của danh sách',()=>{
  assert.ok(html.includes('<span class="viewer-pa" hidden></span>'));
  assert.ok(html.includes("paTag.className='viewer-pa'+(bd&&bd.cls?' is-'"));
  const tag=k=>(new RegExp('\\.tp-dg-tag\\.is-'+k+'\\{color:([^;]+);background:([^}]+)\\}')).exec(css).slice(1).join('|');
  const pa=k=>(new RegExp('\\.viewer-pa\\.is-'+k+'\\{color:([^;]+);background:([^}]+)\\}')).exec(css).slice(1).join('|');
  assert.equal(pa('thay'),tag('thay'));assert.equal(pa('sua'),tag('sua'));
  assert.match(css,/\.viewer-pa\{position:absolute;top:10px;left:10px/);
});
