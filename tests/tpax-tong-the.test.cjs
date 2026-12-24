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
  for(const n of ['Đăng ký xe - Mặt sau','Bằng lái xe - Mặt sau','Sơ đồ hiện trường'])assert.equal(ctx.xOf({loai:'TL',nhom_anh:n}),null,n);
});
test('b208: đủ cách gọi 4 góc xe; ảnh hạng mục tổn thất cùng tên vẫn không tính',()=>{
  for(const n of ['Góc trước trái','Góc trước phải','Góc sau trái','Góc sau phải','Góc trái trước','Trước bên phải','Ảnh sau trái','4 góc xe','Góc chéo'])assert.equal(ctx.docOf({loai:'TC',nhom_anh:n})?.k,'tc',n);
  assert.equal(ctx.xOf({loai:'TT',nhom_anh:'Góc cản trước phải'}),null);
});
test('b208: số máy vào chung mục thông số lốp, số khung giữ mục riêng, lốp tổn thất không tính',()=>{
  assert.equal(ctx.docOf({loai:'TL',nhom_anh:'Số máy'}).k,'lop');assert.equal(ctx.docOf({loai:'TL',nhom_anh:'Thông số lốp'}).k,'lop');
  assert.equal(ctx.docOf({loai:'TL',nhom_anh:'Số khung '}).k,'sk');assert.equal(ctx.xOf({loai:'TT',nhom_anh:'Lốp trước phải'}),null);
  assert.match(src,/names\.push\('Chưa có '\+lack\.join/);
});
