const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const ctx={};vm.createContext(ctx);
vm.runInContext(take('  const REQ=[','  /* ---------- hiệu ứng chờ ảnh TPAX')+';this.docOf=docOf;this.xOf=xOf;this.isDocPh=isDocPh;',ctx);

test('b155: ảnh 4 góc xe tính vào Ảnh tổng thể (Giấy tờ và Duyệt giấy tờ)',()=>{
  for(const n of ['Ảnh bên lái trước xe','Ảnh bên lái sau xe','Ảnh bên phụ trước xe','Ảnh bên phụ sau xe','Ảnh toàn cảnh xe','Ảnh góc trước trái','Góc sau phải']){
    const x={loai:'TC',nhom_anh:n};
    assert.equal(ctx.docOf(x)?.k,'tc',n);assert.equal(ctx.isDocPh(x),true,n);
  }
});
test('b155: ảnh hiện trường, ảnh tổn thất và giấy tờ khác không lẫn vào Ảnh tổng thể',()=>{
  assert.equal(ctx.xOf({loai:'TC',nhom_anh:'Ảnh hiện trường'}),null);
  assert.equal(ctx.xOf({loai:'TT',nhom_anh:'Cửa trước phải'}),null);
  assert.equal(ctx.docOf({loai:'TL',nhom_anh:'Bằng lái xe'}).k,'gplx');
  assert.equal(ctx.docOf({loai:'TL',nhom_anh:'Số máy'}),null);
});
