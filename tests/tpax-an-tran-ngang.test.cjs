/* b385: thẻ "Bổ sung từ ảnh trên Drive" không được rộng hơn màn hình khi tên tệp ảnh rất dài, không có khoảng trắng */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8'),css=fs.readFileSync('tasco-tpax-claims.css','utf8');
const fn=src.slice(src.indexOf('  function anMidName('),src.indexOf('  function anBar0('));
const ctx={esc:s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')};
vm.createContext(ctx);vm.runInContext(fn+';this.mid=anMidName;',ctx);
const rule=sel=>{const m=css.match(new RegExp('^'+sel.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\{([^}]*)\\}','m'));assert.ok(m,'thiếu luật '+sel);return m[1];};

test('tên tệp dài cắt ở giữa: giữ phần đầu co được và 12 ký tự cuối, tên đủ trong title',()=>{
  const name='1798425931567_3373390614537584466_3373390614537584466_n.jpg',h=ctx.mid(name);
  assert.match(h,/^<span class="n" title="1798425931567_3373390614537584466_3373390614537584466_n\.jpg">/);
  assert.ok(h.includes('<span class="n-b">'+name.slice(-12)+'</span>'));
  assert.ok(h.includes('<span class="n-a">'+name.slice(0,-12)+'</span>'));
});
test('tên ngắn không bị tách, tên có ký tự đặc biệt được thoát',()=>{
  assert.equal(ctx.mid('GPLX.jpg'),'<span class="n" title="GPLX.jpg"><span class="n-a">GPLX.jpg</span></span>');
  assert.ok(!ctx.mid('<b>"x".jpg').includes('<b>'));
  assert.equal(ctx.mid(''),'<span class="n" title=""><span class="n-a"></span></span>');
});
test('danh sách ảnh đang đọc dùng tên cắt giữa',()=>{
  assert.ok(src.includes("'</b>'+anMidName(it.name)+'<em>'"));
  assert.ok(!src.includes('<span class="n">\'+esc(it.name)'));
});
test('các lưới trong tab Bổ sung có cột co được, không bị nội dung dài đẩy rộng',()=>{
  for(const sel of ['.tp-bs','.tp-an-p','.tp-an-l','.tp-an-cs','.tp-an-ct','.tp-an-fs'])assert.match(rule(sel),/grid-template-columns:minmax\(0,1fr\)/,sel);
  assert.match(rule('.tp-bs>*'),/min-width:0/);
  assert.match(rule('.tp-an-h>div'),/min-width:0/);
  assert.match(rule('.tp-an-p li'),/min-width:0/);
});
test('tên tệp: phần đầu có dấu …, phần đuôi luôn hiện',()=>{
  const n=rule('.tp-an-p .n'),a=rule('.tp-an-p .n-a'),b=rule('.tp-an-p .n-b');
  assert.match(n,/min-width:0/);assert.match(n,/overflow:hidden/);assert.match(n,/white-space:nowrap/);assert.match(n,/display:flex/);
  assert.match(a,/text-overflow:ellipsis/);assert.match(a,/min-width:0/);
  assert.match(b,/flex:none/);
  assert.match(rule('.tp-an-h p'),/overflow-wrap:anywhere/);
  assert.match(rule('.tp-an-ct b,.tp-an-fs .tp-an-k'),/overflow-wrap:anywhere/);
});
test('mobile.html nạp bản CSS/JS mới, service worker đổi bản cache',()=>{
  const html=fs.readFileSync('mobile.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
  const v=re=>+((re.exec(html)||[])[1]||0);
  assert.ok(v(/tasco-tpax-claims\.css\?v=(\d+)/)>=386&&v(/tasco-tpax-claims\.js\?v=(\d+)/)>=386);
  assert.ok(+((/const CACHE_VERSION = 'v(\d+)';/.exec(sw)||[])[1])>=441);
});
