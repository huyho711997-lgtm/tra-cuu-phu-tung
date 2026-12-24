// b218: form Sửa tab Thông tin — nút × xoá nhanh và một cỡ chữ cho mọi ô
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const cut=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const line=rx=>{const m=src.match(rx);assert.ok(m,String(rx));return m[0];};
const ctx=vm.createContext({window:{},I:{x:'<svg/>',chev:'<svg/>'},esc:s=>String(s).replace(/"/g,'&quot;'),gplxText:String});
vm.runInContext(line(/  const EDIT=.*\n/)+cut('    const fieldHtml=(l,v)=>{','    const anMiss=')+';this.f=fieldHtml;',ctx);
test('ô gõ chữ/số có nút ×, ô ngày/hạng/nhiều dòng thì không',()=>{
  for(const l of ['Số GPLX','Tên lái xe','Điện thoại','Email','Số đăng kiểm']){
    const h=ctx.f(l,'123');
    assert.match(h,/<div class="tp-clr"><input[^>]*placeholder=" "[^>]*><button type="button" class="tp-clr-x" data-tp-clr tabindex="-1" aria-label="Xóa /,l);
  }
  assert.match(ctx.f('Số GPLX','480120495638'),/inputmode="numeric"/);
  for(const l of ['Hạng GPLX','Ngày cấp GPLX','Nguyên nhân'])assert.doesNotMatch(ctx.f(l,'x'),/data-tp-clr/,l);
});
test('ô đọc khi lưu vẫn là input (nút × không chen vào trước)',()=>{
  const h=ctx.f('Số GPLX','1');assert.ok(h.indexOf('<input')<h.indexOf('<button'));
});
test('bấm × xoá ô, báo input, giữ focus; ẩn khi ô trống/đang gửi',()=>{
  assert.match(src,/closest\('\[data-tp-clr\]'\);if\(cx\)\{const f=cx\.parentElement\.querySelector\('input'\);if\(f&&!f\.disabled\)\{f\.value='';f\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\);f\.focus\(\);\}return;\}/);
  assert.match(src,/el\.addEventListener\('pointerdown',keepFocus\)/);
  assert.match(css,/\.tp-clr>input:placeholder-shown\+\.tp-clr-x,\.rm-dv-sec \.tp-clr>input:disabled\+\.tp-clr-x\{display:none\}/);
});
test('mọi ô trong form sửa cùng cỡ chữ 16px, cùng độ đậm',()=>{
  assert.match(css,/\.rm-dv-sec\.is-edit\[data-ed-sec\] \.rm-oc-i :is\(input,textarea,\.tp-pk\)\{font-family:inherit!important;font-size:16px!important;font-weight:600!important/);
  assert.match(css,/\.rm-oc-i \.tp-pk>span\{font:inherit;color:inherit;/);
});
