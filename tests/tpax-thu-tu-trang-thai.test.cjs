const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const S=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
test('b361: trạng thái xếp theo quy trình, hủy nằm cuối',()=>{
  const code=S.slice(S.indexOf('const ST_FLOW='),S.indexOf('const multi=kind',S.indexOf('const ST_FLOW=')));
  const sort=new Function(code+'return stSort;')();
  const flow=['Chờ giám định hiện trường','Đã giám định hiện trường','Chờ giám định chi tiết','Đã giám định chi tiết','Chờ duyệt PASC','Đã duyệt PASC','Chờ duyệt HSBT','Đã duyệt HSBT','Đã duyệt bảo lãnh','Chờ duyệt ĐNTT','Kế toán duyệt','Đã thanh toán','Trạng thái mới','HSBT hủy'];
  assert.deepStrictEqual([...flow].reverse().sort(sort),flow);
  assert.match(S,/filter\(Boolean\)\)\]\.sort\(stSort\)/);
});
