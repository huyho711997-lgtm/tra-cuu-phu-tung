const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
test('màn chi tiết hồ sơ khoá kéo ngang, chỉ cuộn dọc',()=>{
  const rule=css.match(/^\.tp-detail \.rb-body\{overflow-x:hidden;[^}]*\}/m);
  assert.ok(rule);assert.match(rule[0],/touch-action:pan-y/);assert.match(rule[0],/overscroll-behavior-x:none/);
});
