const test=require('node:test'),assert=require('node:assert/strict');
const {compute,parseVn,waitText}=require('../tasco-home-board.js');
const wait=v=>/^Chờ .*duyệt/i.test(v)&&!/ĐNTT/.test(v);
const now=new Date(2026,11,28,20,0).getTime();
const row=(so,trang_thai,cho,trinh)=>({so_hs:so,trang_thai,duyet:cho===undefined?null:{cho,trinh}});
test('chỉ đếm hồ sơ chờ ở LV2, hồ sơ trình lâu nhất xếp trước',()=>{
  const d=compute([row('a','Chờ duyệt PASC','2','28/12/2026 11:01'),row('b','Chờ duyệt HSBT',2,'25/12/2026 09:00'),
    row('c','Chờ duyệt PASC','4','20/12/2026 09:00'),row('d','Đã duyệt PASC','2','20/12/2026 09:00'),row('e','Chờ duyệt PASC')],wait,now);
  assert.deepEqual(d.mine.map(r=>r.so_hs),['b','a']);
  assert.deepEqual(d.mine.map(r=>r.wait),['Chờ 3 ngày','Hôm nay']);
  assert.equal(d.unknown,1);
});
test('chia 3 giai đoạn theo trạng thái, bỏ hồ sơ đã xong',()=>{
  const d=compute([row('a','Chờ giám định chi tiết'),row('b','Đã giám định chi tiết'),row('c','Chờ duyệt PASC','3'),row('d','Đã duyệt PASC'),row('e','Đã thanh toán')],wait,now);
  assert.deepEqual(d.stages.map(g=>g.n),[1,2,1]);
});
test('ngày giờ thiếu hoặc dữ liệu rỗng không làm hỏng danh sách',()=>{
  assert.ok(Number.isNaN(parseVn('')));assert.equal(waitText(NaN,now),'');
  assert.deepEqual(compute(null,wait,now).mine,[]);
});

test('banner trang chủ giãn hết chiều ngang, không co theo chữ của từng thẻ', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'tasco-home-highlights.css'), 'utf8');
  assert.match(css, /#homeSection \.wh-carousel\{[^}]*align-self:stretch;width:100%/);
});
