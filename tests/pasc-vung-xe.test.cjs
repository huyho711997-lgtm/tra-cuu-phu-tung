const test=require('node:test'),assert=require('node:assert');
const {vungXe}=require('../tasco-tpax-review.js');
test('nhóm hạng mục theo vùng xe',()=>{
  const cases={'Capo':'dau','Cản trước':'dau','Chắn bùn phía dưới cản trước':'dau','Tai xe trái':'dau','Cốp sau':'duoi','Ốp bạc cản sau':'duoi','Cửa sau phải':'than','Tấm chắn gầm dọc sườn xe trái':'than','Đèn gầm trái':'khac'};
  for(const [n,z] of Object.entries(cases))assert.equal(vungXe(n),z,n);
});
