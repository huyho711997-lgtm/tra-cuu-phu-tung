const test=require('node:test'),assert=require('node:assert');
const Z=require('../tasco-tpax-zshare.js');

test('tên tệp bỏ ký tự cấm, không trùng, đúng đuôi',()=>{
  const used=new Set();
  assert.strictEqual(Z.fileName('47A-000.00','Cản/trước',"jpg",used),'47A-000.00 - Cản trước.jpg');
  assert.strictEqual(Z.fileName('47A-000.00','Cản/trước','jpg',used),'47A-000.00 - Cản trước (2).jpg');
  assert.strictEqual(Z.fileName('','','pdf',used),'Tep.pdf');
  assert.strictEqual(Z.fileName('','Bảo lãnh.pdf','pdf',used),'Bảo lãnh.pdf');
});
test('lời nhắn chỉ ghi đã duyệt và số tiền khi có căn cứ',()=>{
  assert.ok(!/duyệt/.test(Z.message({plate:'47A',so:'S1',approved:false,amount:5000})));
  assert.ok(/đã được duyệt\./.test(Z.message({plate:'47A',so:'S1',approved:true,amount:0})));
  assert.ok(/12\.500\.000 đ/.test(Z.message({plate:'47A',so:'S1',approved:true,amount:12500000})));
});
test('chia sẻ web: báo không hỗ trợ / huỷ / thành công',async()=>{
  const nav=globalThis.navigator;
  const set=v=>Object.defineProperty(globalThis,'navigator',{value:v,configurable:true});
  try{
    set({canShare:()=>false});assert.strictEqual(await Z.share([1]),'unsupported');
    set({canShare:()=>true,share:async()=>{const e=new Error('x');e.name='AbortError';throw e;}});assert.strictEqual(await Z.share([1]),'cancelled');
    set({canShare:()=>true,share:async()=>{}});assert.strictEqual(await Z.share([1]),'ok');
  }finally{set(nav);}
});
