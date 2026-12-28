'use strict';
// b410: thông báo hồ sơ mới kèm số tiền đang trình và kết quả soát giấy tờ của máy trung gian.
const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs');
const notice=require('../tasco-case-notice.js'),soat=require('../tasco-tpax-soat.js'),inbox=require('../server/case-web-push/windows/inbox.cjs');
const {snapshot,advance}=require('../server/case-web-push/windows/tpax-pasc.cjs');
const ref='b'.repeat(32),group='c'.repeat(24),now=Date.now();
const row=x=>({so:'TPAX/XCG-01/2026/0002845',pending:true,plate:'48A18602',garage:'CÔNG TY TNHH Ô TÔ CÔNG THÀNH',buoc:'Chờ duyệt HSBT',tien:41795532,soat:{hop_le:13,can_soat:5,xong:true},...x});
const send=r=>{const snap=at=>snapshot({rows:[at?r:{so:r.so,pending:false}],at:now+at,total:1,scope:'Z'},now);return Object.values(advance(advance(null,snap(0),now),snap(1),now).pending)[0];};
const data=r=>{const p=send(r);return notice.payload('tpax_pasc',p.plate,p.garage,group,p.x);};
const show=r=>notice.render({...JSON.parse(JSON.stringify(data(r))),noticeRef:ref});
test('thông báo đẩy ghi bước duyệt, số tiền đang trình và kết quả soát',()=>{
  const n=show(row());assert.equal(n.title,'Hồ sơ mới chờ duyệt HSBT');
  assert.equal(n.body,'Đang trình 41.795.532 đ\n48A-186.02 · Gara CÔNG TY TNHH Ô TÔ CÔNG THÀNH\nCần soát 5/18 mục');assert.equal(n.pasc,ref);
  assert.match(show(row({buoc:'Chờ duyệt PASC',soat:{hop_le:18,can_soat:0,xong:true}})).body,/Giấy tờ hợp lệ 18\/18 mục$/);
  assert.match(show(row({soat:{xong:false}})).body,/Chưa soát được giấy tờ$/);assert.match(show(row({soat:{hop_le:10,can_soat:8,xong:false}})).body,/Cần soát 8\/18 mục, chưa soát xong$/);
  assert.ok(!JSON.stringify(data(row())).includes('0002845'),'không gửi số hồ sơ');
});
test('dữ liệu lạ bị bỏ, thông báo vẫn đi; extension cũ vẫn như trước',()=>{
  const n=show(row({buoc:'<b>x</b>',tien:'5 tỷ',soat:'x'}));assert.equal(n.title,'Hồ sơ mới chờ duyệt PASC');assert.ok(!/trình \d|<b>/.test(n.body));
  assert.equal(show({so:'TPAX/A',pending:true,plate:'47A12345',garage:'GARA MẪU'}).body,'47A-123.45 · GARA MẪU');
});
test('tin đẩy: service worker cũ vẫn hiện số tiền, bản mới không hiện hai lần',()=>{
  for(const g of ['Vinfast Đắk Lắk','CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ Ô TÔ '+'Ô'.repeat(60),'']){
    const raw={...notice.pascPush(data(row({garage:g}))),noticeRef:ref};assert.ok(Array.from(raw.garage).length<=52);
    // bản cũ: biển số · garageName(garage)
    const {buoc,tien,soat:_,gara,...cu}=raw;assert.match(notice.render(cu).body,/^48A-186\.02 · Gara .* · 41,795,532 đ$/);
    const n=notice.render(raw);assert.match(n.body,/^Đang trình 41\.795\.532 đ\n48A-186\.02/);assert.ok(!/41,795|chưa rõ/.test(n.body));
  }
  assert.equal(notice.pascPush({garage:'Gara A'}).garage,'Gara A');
});
test('người trình: có trong tin đẩy, chuông, bảng kết quả; tên lạ thì bỏ',async()=>{
  const r=row({nguoi:'Huỳnh Văn Phúc',garage:'Vinfast Đắk Lắk'}),d=data(r),raw={...notice.pascPush(d),noticeRef:ref};
  assert.equal(notice.render(raw).body,'Đang trình 41.795.532 đ\nNgười trình: Huỳnh Văn Phúc\n48A-186.02 · Gara Vinfast Đắk Lắk\nCần soát 5/18 mục');
  const {buoc,tien,soat:_,nguoi,gara,...cu}=raw;assert.equal(notice.render(cu).body,'48A-186.02 · Gara Vinfast Đắk Lắk · Huỳnh Văn Phúc · 41,795,532 đ');
  const dai=notice.pascPush(data(row({nguoi:'Nguyễn Hoàng Phương Khánh Linh Đan',garage:'CÔNG TY TNHH '+'Ô'.repeat(80),tien:999999999999})));assert.ok(Array.from(dai.garage).length<=52);
  let w;await inbox.record({raw:async(_,o)=>{w=o.body;}},'u',d,ref);const u=notice.pascUnpack(w.garage);assert.equal(u.nguoi,'Huỳnh Văn Phúc');assert.equal(u.garage,'Gara Vinfast Đắk Lắk');
  for(const x of ['<b>x</b>','a@b.vn','0912345678',5])assert.equal('nguoi' in data(row({nguoi:x})),false);
  assert.match(soat.html(V,{nguoi:'A <b>'}),/Người trình: A &lt;b&gt;/);
});
test('chuông: ghép vừa 110 ký tự theo Firebase Rules, tách lại đủ phần',async()=>{
  for(const r of [row(),row({garage:'GARA '+'Ô'.repeat(200),tien:999999999999,soat:{hop_le:20,can_soat:79,xong:false}}),row({soat:{hop_le:18,can_soat:0,xong:true}})]){
    let w;await inbox.record({raw:async(_,o)=>{w=o.body;}},'u',data(r),ref);assert.ok([...w.garage].length<=110&&w.garage.length<=110);assert.deepEqual(Object.keys(w).sort(),['at','garage','kind','plate','ref']);
    const u=notice.pascUnpack(w.garage);assert.equal(u.buoc,'HSBT');assert.match(u.tien,/ đ$/);assert.ok(u.soat);assert.match(u.garage,/^G/i);
  }
  assert.deepEqual(notice.pascUnpack('Gara A · B'),{buoc:'',tien:'',soat:'',nguoi:'',garage:'Gara A · B'});
});
const V={v:1,trinh:'28/12/2026 12:02',at:'2026-12-28T16:05:00Z',du:true,muc:[{k:'phi',t:'Phí',st:'ok',ly_do:'Đã đóng'},{k:'x',t:'Cà vẹt <b>',st:'soat',ly_do:'Lệch "tên"'}]};
test('bảng kết quả: cần soát hiện ngay, hợp lệ thu gọn, chữ được mã hóa',()=>{
  const h=soat.html(V,{trinh:V.trinh});assert.match(h,/1 mục cần soát/);assert.match(h,/23:05 28\/12/);assert.match(h,/Cà vẹt &lt;b&gt;/);assert.ok(!h.includes('Đã đóng'));assert.match(soat.html(V,{open:true}),/Đã đóng/);
  assert.match(soat.html({...V,du:false}),/Chưa soát trọn vẹn/);assert.match(soat.html({...V,muc:[V.muc[0]]}),/Tất cả hợp lệ/);
});
test('kết quả của lần trình trước hoặc hỏng: không hiện',()=>{for(const v of [null,{},{v:1,muc:[]},'x'])assert.equal(soat.html(v,{}),'');assert.equal(soat.html(V,{trinh:'29/12/2026 08:00'}),'');});
test('đã nạp trong app và service worker',()=>{
  const m=readFileSync('mobile.html','utf8'),s=readFileSync('sw.js','utf8');
  for(const f of ['tasco-tpax-soat.js?v=412','tasco-case-notice.js?v=case-card-12','tasco-case-inbox.js?v=9','tasco-case-inbox.css?v=6']){assert.ok(m.includes(f),f);assert.ok(s.includes(f),f);}
  assert.ok(m.indexOf('tasco-case-notice.js')<m.indexOf('tasco-case-inbox.js?')&&m.indexOf('tasco-tpax-soat.js')<m.indexOf('tasco-tpax-claims.js?'));
});
