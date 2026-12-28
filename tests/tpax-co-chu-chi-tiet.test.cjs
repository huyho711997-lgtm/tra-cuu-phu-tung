const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const C=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
test('b408: thẻ đầu màn chi tiết và khối Số tiền bồi thường dùng cỡ chữ nhỏ lại',()=>{
  const t=C.slice(C.indexOf('/* b408:'));
  assert.ok(C.indexOf('/* b408:')>0);
  assert.match(t,/\.rm-gname\{font-size:15px/);
  assert.match(t,/\.tp-hero-dp\{min-height:24px;font-size:10\.5px\}/);
  assert.match(t,/\.tp-kl header strong\{font-size:18px/);
  assert.match(t,/\.tp-kl header u\{font-size:12px\}/);
});
