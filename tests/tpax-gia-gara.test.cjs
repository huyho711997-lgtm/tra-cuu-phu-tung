// b242: giá sơ bộ gửi gara — số khớp tab Làm PASC, không lộ thông tin nội bộ, dòng chưa xong không cộng tổng
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
globalThis.window=globalThis;const rv=require('../tasco-tpax-review.js'),R=globalThis.TascoTpaxReview||rv,g0=require('../tasco-tpax-gara.js'),G=globalThis.TascoTpaxGara||g0;
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const ln=(ten,loai,tien,duyet,x={})=>({id:ten,ten_bg:ten,loai,tien,duyet,sl:1,kh:0,hang_muc:'TPAX/HMTT/XCG/0014',ten_hm:'TÊN HẠNG MỤC TPAX',muc_do_ten:'Vỡ nặng',...x});
const rec={so_hs:'TPAX/XCG-01/2026/0001759',gara:'Gara Thuận Phúc',detail:{ho_so:{hang_xe_ten:'HAECO',hieu_xe_ten:'Chưa có',nam_sx:'2024'}}};
const mk=(lines,x={})=>G.model({s:{lines,gg:10,...x},rec,R,plate:'50H71348',now:new Date(2026,11,25)});
test('tổng, giảm giá, sau giảm bằng đúng tab Làm PASC, cả khi có mức riêng theo loại và theo dòng',()=>{
  const lines=[ln('Đèn','PT',2200000,2000000),ln('Công','NC',850000,800000,{rate:0}),ln('Sơn','SON',1600000,1233333)],s={lines,gg:10,ggBy:{SON:7.5}},m=mk(lines,{ggBy:{SON:7.5}}),t=R.pascDraftTotals(s);
  assert.deepEqual([m.gara,m.proposal,m.cut,m.net],[t.gara,t.proposal,t.discount,t.net]);assert.equal(m.rows.reduce((a,r)=>a+r.after,0),m.net);assert.equal(m.one,0);
  const x=G.message(m,R,{gara:true,lines:true});assert.match(x,/1\. Đèn: 2\.200\.000 → 2\.000\.000 \(giảm 10%\)/);assert.match(x,/2\. Công: 850\.000 → 800\.000\n/);assert.match(x,/\(giảm 7,5%\)/);
});
test('cùng một mức giảm thì ghi một lần ở tổng; không giảm thì không có dòng giảm giá',()=>{
  let x=G.message(mk([ln('A','PT',100000,100000),ln('B','NC',50000,0)]),R,{lines:true});assert.match(x,/Giảm giá 10%: -10\.000 đ/);assert.doesNotMatch(x,/\(giảm/);assert.match(x,/2\. B: 0\n/);
  x=G.message(mk([ln('A','PT',100000,100000)],{gg:0}),R,{});assert.doesNotMatch(x,/Giảm giá|Sau giảm/);assert.match(x,/Giá đề xuất: 100\.000 đ/);
});
test('dòng chưa có giá hoặc giá sai ghi "đang xem xét", không cộng tổng',()=>{
  const m=mk([ln('A','PT',100000,90000),ln('B','PT',50000,null),ln('C','PT',50000,60000)]);assert.equal(m.wait,2);assert.equal(m.done,1);assert.equal(m.proposal,90000);assert.equal(m.gara,100000);
  const x=G.message(m,R,{lines:true,gara:true});assert.match(x,/2\. B: đang xem xét/);assert.match(x,/3\. C: đang xem xét/);assert.match(x,/Chưa gồm 2 mục/);
});
test('luôn ghi rõ là giá sơ bộ; không lộ hạng mục TPAX, mức độ, kho giá; ghi chú và giá gara theo lựa chọn',()=>{
  const m=mk([ln('Đèn','PT',2200000,2000000,{ghi_chu:'Giá kho 1.500.000'})]);
  const x=G.message(m,R,{lines:true});assert.match(x,/Giá sơ bộ, chưa phải giá duyệt chính thức/);assert.doesNotMatch(x,/TÊN HẠNG MỤC|Vỡ nặng|HMTT|Giá kho|2\.200\.000/);assert.match(G.message(m,R,{lines:true,note:true}),/Giá kho/);assert.equal(m.car,'HAECO 2024');
  assert.match(src,/let opt=\{gara:true,note:false\}/);
});
test('danh bạ: chỉ nhận gara trùng hẳn tên và duy nhất',()=>{
  const L=[{name:'Garage Ô Tô Thuận Phúc',phone:'0905123456'},{name:'Gara Thuận Phúc 2',phone:'09'},{name:'Mazda Trường Linh',phone:'1'},{name:'THACO Trường Linh',phone:'2'}];
  assert.equal(G.contact('GARA THUẬN PHÚC',L).phone,'0905123456');assert.equal(G.contact('Trường Linh',L),null);assert.equal(G.contact('Gara',L),null);assert.equal(G.contact('Thuận Phúc',[L[0],L[0]]),null);
  assert.equal(G.fileName({plate:'50H-713.48'}),'Gia-so-bo_50H71348.png');
});
test('app không tự gửi và không ghi gì lên TPAX',()=>{
  const f=src.slice(src.indexOf('  function gsOpen('),src.indexOf('  function rvZalo('));assert.doesNotMatch(f,/tpax_jobs|dgJob|\.insert\(|\.upsert\(/);assert.match(f,/TascoNativeShare/);
});
