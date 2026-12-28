const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const C=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
test('b409: thẻ Bổ sung từ ảnh trên Drive thu nhỏ (icon, tiêu đề, mô tả, nút)',()=>{
  const i=C.indexOf('/* b409:');assert.ok(i>0);const t=C.slice(i);
  assert.match(t,/\.tp-bs \.tp-an-ic\{width:30px;height:30px/);
  assert.match(t,/\.tp-bs \.tp-an-h b\{font-size:13px/);
  assert.match(t,/\.tp-bs \.tp-an-h p\{font-size:11\.5px/);
  assert.match(t,/\.tp-bs \.tp-an-cta\{min-height:40px[^}]*font-size:12\.5px/);
});
