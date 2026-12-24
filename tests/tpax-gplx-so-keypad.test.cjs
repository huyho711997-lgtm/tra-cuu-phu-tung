// b217: ô "Số GPLX" trong tab Thông tin mở bàn phím số trên điện thoại
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
test('ô Số GPLX có inputmode numeric, các ô chữ khác giữ bàn phím thường',()=>{
  const m=src.match(/:'<input'\+at\+' type=.*\n/);assert.ok(m,'không thấy dòng tạo ô input');
  assert.match(m[0],/e\[0\]==='gplx_so'\?' inputmode="numeric" pattern="\[0-9\]\*"'/);
  assert.match(src,/'Số GPLX':\['gplx_so','text',0\]/);
  assert.doesNotMatch(m[0],/inputmode="numeric"'\)?:''\)\+'>'.*t==='text'/);
});
