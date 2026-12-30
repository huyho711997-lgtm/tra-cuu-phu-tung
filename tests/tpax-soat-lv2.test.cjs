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
  for(const f of ['tasco-tpax-soat.js?v=434-soat-gon','tasco-case-notice.js?v=case-card-12','tasco-case-inbox.js?v=11-dong-bo','tasco-case-inbox.css?v=9-chu-nho']){assert.ok(m.includes(f),f);assert.ok(s.includes(f),f);}
  assert.ok(m.indexOf('tasco-case-notice.js')<m.indexOf('tasco-case-inbox.js?')&&m.indexOf('tasco-tpax-soat.js')<m.indexOf('tasco-tpax-claims.js?'));
});
// b430: kho "lấy trước" đầy nên máy trung gian không có ảnh nào, extension ghi "Hồ sơ chưa có ảnh X" dù TPAX có đủ (49B20165, 29/12/2026).
const RONG={dk:{anh:0,doc:0},dkx:{anh:0,doc:0},gcn:{anh:0,doc:0},lop:{anh:0,doc:0},gplx:{anh:0,doc:0}};
const M49=[{k:'phi',t:'Phí bảo hiểm',st:'ok',ly_do:'Đã đóng phí.'},{k:'gplx_anh',t:'Đối chiếu ảnh GPLX',st:'soat',ly_do:'Hồ sơ chưa có ảnh GPLX.'},
  {k:'dk_xe',t:'Đăng kiểm đúng xe',st:'soat',ly_do:'Hồ sơ chưa có ảnh đăng kiểm.'},{k:'lop',t:'Cỡ lốp so với đăng kiểm',st:'soat',ly_do:'Hồ sơ chưa có ảnh thông số lốp, số máy hoặc tổng thể.'},
  {k:'cavet',t:'Cà vẹt: chủ xe',st:'soat',ly_do:'Hồ sơ chưa có ảnh đăng ký xe.'},
  {k:'mdsd',t:'Mục đích sử dụng',st:'soat',ly_do:'Đơn ghi không kinh doanh, chưa đối chiếu được với đăng kiểm (hồ sơ chưa có ảnh đăng kiểm).'},
  {k:'gplx_han',t:'Hạn GPLX',st:'soat',ly_do:'GPLX hết hạn ngày 01/01/2026.'}];
const V49={v:1,at:'2026-12-29T10:15:35.993Z',du:false,loi:['chưa lấy đủ ảnh giấy tờ'],anh:RONG,muc:M49};
test('kho lấy trước đầy: "chưa có ảnh" thành "chưa lấy được ảnh", lý do khác giữ nguyên',()=>{
  const r=soat.of(V49),by=k=>r.muc[M49.findIndex(x=>x.k===k)].s;
  assert.equal(by('gplx_anh'),'Chưa lấy được ảnh GPLX.');assert.equal(by('dk_xe'),'Chưa lấy được ảnh đăng kiểm.');
  assert.equal(by('lop'),'Chưa lấy được ảnh thông số lốp, số máy hoặc tổng thể.');assert.equal(by('cavet'),'Chưa lấy được ảnh đăng ký xe.');
  assert.equal(by('mdsd'),'Đơn ghi không kinh doanh, chưa đối chiếu được với đăng kiểm (chưa lấy được ảnh đăng kiểm).');
  assert.equal(by('gplx_han'),'GPLX hết hạn ngày 01/01/2026.');assert.equal(r.hut,5);assert.equal(r.soat.length,6,'vẫn là mục cần soát, không tự cho qua');
  const h=soat.html(V49);assert.match(h,/máy trung gian chưa lấy được ảnh giấy tờ của 5 mục/);assert.ok(!/Hồ sơ chưa có ảnh/.test(h));assert.match(h,/6 mục cần soát/);
});
test('app thấy ảnh ở tab Giấy tờ: ghi số ảnh đang có; app thấy thiếu và extension lấy đủ: giữ "Hồ sơ chưa có"',()=>{
  const docs={gplx:4,dk:1,dkx:1,gcn:1,lop:2};
  const r=soat.of({...V49,loi:[],du:true},null,docs);
  assert.equal(r.muc[1].s,'Chưa lấy được ảnh GPLX. Trên hồ sơ có 4 ảnh, xem ở tab Giấy tờ.');assert.equal(r.muc[4].s,'Chưa lấy được ảnh đăng ký xe. Trên hồ sơ có 1 ảnh, xem ở tab Giấy tờ.');
  // Hồ sơ thật sự thiếu: extension lấy đủ kho (không có loi) và app cũng không thấy ảnh nhóm đó
  const that={...V49,loi:[],du:true,anh:{...RONG,gplx:{anh:0,doc:0},dk:{anh:2,doc:2}}};
  assert.equal(soat.of(that,null,{gplx:0,dk:2,dkx:1,gcn:1,lop:2}).muc[1].s,'Hồ sơ chưa có ảnh GPLX.');assert.equal(soat.of(that).muc[1].s,'Hồ sơ chưa có ảnh GPLX.');
  assert.match(soat.html(that),/Hồ sơ chưa có ảnh GPLX/);
  // Extension báo chưa lấy đủ nhưng nhóm đó kho đã có ảnh: lý do là kết luận thật, giữ nguyên
  assert.equal(soat.of({...V49,anh:{...RONG,gplx:{anh:3,doc:3}}}).muc[1].s,'Hồ sơ chưa có ảnh GPLX.');
  // Bản soát cũ không có trường anh: không đoán
  const {anh:_,...cu}=V49;assert.equal(soat.of(cu).muc[1].s,'Hồ sơ chưa có ảnh GPLX.');
});
test('app gửi số ảnh giấy tờ theo nhóm cho bản soát và vẽ lại khi ảnh về',()=>{
  const c=readFileSync('tasco-tpax-claims.js','utf8');
  assert.match(c,/TascoTpaxSoat\.html\(sv\.soat,\{docs:soatDocs\(openSo\)/);assert.match(c,/const soatDocs=so=>\{if\(ph\.so!==so\|\|!ph\.list\.length\)return null;/);
  assert.match(c,/function phPaint\(\)\{[^\n]*soatRe\(\);\}/);
});
