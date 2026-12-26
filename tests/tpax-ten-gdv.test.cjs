const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const js=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
test('hiện họ tên GĐV theo tài khoản, lấy tên phổ biến nhất, chưa có tên thì dùng tài khoản',()=>{
  const i=js.indexOf('const gdvNames='),j=js.indexOf('\n  }',js.indexOf('function gdvLearn('))+4;
  const m=new Function(js.slice(i,j)+'\nreturn {gname,gdvLearn};')();
  const r=(gdv,ten_gdv)=>({gdv,ten_gdv});
  m.gdvLearn([r('huy.hq@x','Huỳnh Văn Phúc'),r('huy.hq@x','Hồ Quang Huy'),r('huy.hq@x','Hồ Quang Huy'),r('huy.nq3@x','Nguyễn Quang Huy'),r('moi@x','')]);
  assert.strictEqual(m.gname('huy.hq@x'),'Hồ Quang Huy');assert.strictEqual(m.gname('huy.nq3@x'),'Nguyễn Quang Huy');
  assert.strictEqual(m.gname('moi@x'),'moi');assert.strictEqual(m.gname(''),'—');
});
