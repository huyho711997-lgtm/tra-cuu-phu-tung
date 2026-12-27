const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const S=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
test('b363: thẻ danh sách hiện dự phòng, ưu tiên du_phong, không có số thì ẩn',()=>{
  const code=S.slice(S.indexOf('function dpCard(r){'),S.indexOf('/* b337: thẻ trắng'));
  const f=new Function(code+'return dpCard;')();
  assert.match(f({du_phong:200000000,so_tien:'6000000'}),/200\.000\.000đ/);
  assert.match(f({du_phong:null,so_tien:'6000000'}),/6\.000\.000đ/);
  assert.equal(f({so_tien:null}),'');
  assert.match(S,/dr-xerow[\s\S]{0,200}dpCard\(r\)/);
});
