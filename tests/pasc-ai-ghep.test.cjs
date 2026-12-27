const test=require('node:test'),assert=require('node:assert');
const R=require('../tasco-tpax-review.js');
const items=['Cốp sau','Tai xe trái','Capo'].map((ten,i)=>({ten,hang_muc:'H'+i,so_id_doi_tuong:'1',chinh_hang:'C'}));
const mk=()=>R.sheet({lines:[{id:'a',ten_bg:'GÒ MÓP CỐP SAU',loai:'NC',hang_muc:'H0',phu:true},{id:'b',ten_bg:'SƠN TAI XE P',loai:'SON'},{id:'c',ten_bg:'GÒ MÓP NẮP CAPO',loai:'NC'},{id:'d',ten_bg:'Đã chọn tay',hang_muc:'H2',ten_hm:'Capo'}]});
test('AI ghép dòng cam, không đè dòng đã chọn, không ghép ngược bên',()=>{
  const s=mk(),input=R.mapInput(s,items);
  assert.deepEqual(input.lines.map(l=>l.id),['a','b','c']);
  const n=R.mapApply(s,input,'```json\n{"ghep":[{"dong":1,"so":1},{"dong":2,"so":2},{"dong":3,"so":3},{"dong":9,"so":1},{"dong":3,"so":99}]}\n```');
  assert.equal(n,2);
  assert.equal(s.lines[0].phu,false);assert.equal(s.lines[0].aiHm,'H0');
  assert.equal(s.lines[1].hang_muc,'');   // phải ≠ trái
  assert.equal(s.lines[2].hang_muc,'H2');assert.equal(s.lines[3].aiHm,'');
  assert.equal(R.sheet(JSON.parse(JSON.stringify(s))).lines[0].aiHm,'H0');
});
test('không còn dòng cam thì không hỏi AI; trả lời hỏng thì báo lỗi',()=>{
  assert.equal(R.mapInput({lines:[{id:'x',ten_bg:'a',hang_muc:'H0'}]},items),null);
  const s=mk();assert.throws(()=>R.mapApply(s,R.mapInput(s,items),'không biết'));
});
