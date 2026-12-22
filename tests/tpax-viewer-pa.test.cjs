const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const html=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
test('phương án không chiếm ô số liệu đối chiếu; giữ nguyên trạng thái và ghi chú đổi phương án',()=>{
  const info=js.slice(js.indexOf('const lineInfo=()=>{'),js.indexOf('const openLine='));
  assert.ok(info.includes("cls:l.pa==='T'?'thay':l.pa==='S'?'sua':'none'"));
  assert.ok(!info.includes("R('Phương án'"));
  assert.match(info,/return \{title:[^]*badge,/);
  assert.match(info,/sub:l.paEdit\?'Đổi từ /);
});
test('nhãn phương án nằm cạnh ngày giờ trong header, không che ảnh',()=>{
  const header=html.match(/<header class="viewer-header">[^]*?<\/header>/)[0];
  assert.match(header,/<div class="viewer-meta"><time data-viewer-date><\/time><span class="viewer-pa" hidden><\/span><\/div>/);
  const stage=html.match(/<div class="viewer-stage" tabindex[^]*?<section class="viewer-doc"/)[0];
  assert.doesNotMatch(stage,/viewer-pa/);
  assert.match(css,/\.viewer-pa\.is-thay\{color:#efcd91;background:#382d25/);
  assert.match(css,/\.viewer-pa\.is-sua\{color:#a9ded8;background:#183b42/);
  assert.match(css,/\.viewer-meta\{[^}]*flex-wrap:wrap/);
  assert.doesNotMatch(css,/\.viewer-pa\{[^}]*position:absolute/);
});
test('render badge đúng icon, phương án đổi, và ẩn sạch khi chuyển qua ảnh giấy tờ',()=>{
  const start=html.indexOf('      const bd=d&&d.badge,pa=');
  const end=html.indexOf('      docbox.hidden=',start);
  const paTag={};const ctx={paTag,d:null,glyph:k=>'<'+k+'>',escape:s=>String(s).replace(/</g,'&lt;')};
  vm.createContext(ctx);const paint=new vm.Script('{'+html.slice(start,end)+'}');
  for(const [cls,text,icon] of [['thay','Thay thế','replace'],['sua','Sửa chữa','repair'],['none','Chưa có phương án','info']]){
    ctx.d={badge:{cls,text,sub:'Đổi từ <mẫu>'}};paint.runInContext(ctx);
    assert.equal(paTag.hidden,false);assert.equal(paTag.className,'viewer-pa is-'+cls);
    assert.match(paTag.innerHTML,new RegExp('^<'+icon+'>'));assert.match(paTag.innerHTML,/<small>Đổi từ &lt;mẫu><\/small>/);
  }
  ctx.d={rows:[]};paint.runInContext(ctx);assert.equal(paTag.hidden,true);assert.equal(paTag.innerHTML,'');
});
