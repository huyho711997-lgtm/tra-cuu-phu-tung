const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),R=f=>fs.readFileSync(path.join(root,f),'utf8'),G=require(path.join(root,'tasco-tpax-gara-send.js'));
const c={so_hs:'TPAX/XCG-01/2026/0000011',bien_xe:'47A-000.11',ten_kh:'NGUYỄN VĂN A',gara:'Gara <b>',ma_trang_thai:'TPAX/TTHS/11'};
const view=o=>G.boxHtml({claim:c,state:{k:'new',text:''},pair:null,edit:null,err:'',...o});
test('b442 lời nhắn chỉ có biển số, không có tên chủ xe hay giá',()=>{
  assert.equal(G.message(c),'Em gửi Anh/Chị thông báo duyệt phương án sửa chữa và bảo lãnh thanh toán của xe 47A-000.11.');
});
test('b442 đang thử thì người nhận vẫn là Tài khoản chính, kể cả khi đã ghép',()=>{
  const h=view({pair:{loai:'nhom',ten:'Nhóm <x>'}});
  assert.match(h,/<b>Tài khoản chính<\/b>/);assert.match(h,/Đã ghép nhóm: Nhóm &lt;x&gt;/);assert.match(h,/data-gs-send>Gửi ngay/);
  assert.ok(!h.includes('Gara <b>'));assert.ok(!h.includes('NGUYỄN VĂN A'));
});
test('b442 sai trạng thái hoặc đã gửi thì không có nút gửi',()=>{
  assert.ok(!view({claim:{...c,ma_trang_thai:'TPAX/TTHS/09'}}).includes('data-gs-send'));
  assert.ok(!view({state:{k:'sent',text:'Đã gửi.'}}).includes('data-gs-send'));
});
test('b442 ghép nhóm có lời cảnh báo, ghép cá nhân thì không',()=>{
  assert.match(view({edit:{loai:'nhom',ten:''}}),/Mọi người trong nhóm/);
  assert.ok(!view({edit:{loai:'ca_nhan',ten:''}}).includes('Mọi người trong nhóm'));
});
test('b442 đã gửi thì khoá, không rõ kết quả thì bắt xem Zalo trước',()=>{
  assert.equal(G.sendState([{status:'error',result:'x'},{status:'done',result:'Đã gửi'}]).k,'sent');
  assert.equal(G.sendState([{status:'pending'}]).k,'wait');
  assert.equal(G.sendState([{status:'error',result:'CẦN KIỂM TRA ZALO: quá giờ'}]).k,'check');
  assert.equal(G.sendState([]).k,'new');assert.equal(G.MIN_EXT,200);
});
test('b442 nằm trong hồ sơ, không còn trang riêng',()=>{
  const m=R('mobile.html'),a=R('tasco-tpax-claims.js');
  assert.ok(m.includes('tasco-tpax-gara-send.js?v=445-bong-chat'));assert.ok(m.includes('tasco-tpax-gara-send.css?v=445-bong-chat'));
  assert.ok(a.includes('data-gs-box'));assert.ok(!a.includes('data-gs-open'));assert.match(a,/TascoTpaxGaraSend\?\.mount\(/);
});
test('b445 mỗi người một cuộc chat, lấy câu chờ mới nhất; tên lạ không chèn được mã',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const rows=[{id:3,chat:'Nhóm',nguoi:'<b>x',noi_dung:'<img>',trang_thai:'moi',tao_luc:'2026-12-31T00:00:00Z'},{id:2,chat:'Nhóm',nguoi:'<b>x',noi_dung:'a',trang_thai:'moi',tao_luc:'2026-12-31T00:00:00Z'},{id:1,chat:'Nhóm',nguoi:'B',noi_dung:'b',trang_thai:'bo_qua',tao_luc:'2026-12-31T00:00:00Z'}];
  const t=C.threads(rows);assert.equal(t.length,1);assert.deepEqual(t[0].ids,[3,2]);
  const h=C.headHtml(rows[0],null,[])+C.historyHtml(rows);assert.ok(!h.includes('<img>'));assert.ok(!h.includes('<b>x'));
});
test('b445 chỉ gửi tệp đã tích; đủ hai tệp mới tính là đã gửi gara',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  assert.deepEqual(C.changesFor(1,'a',new Set(),false),{traloi:1,text:'a',tep:[]});
  assert.deepEqual(C.changesFor(1,'a',new Set(['14']),false),{traloi:1,text:'a',tep:['14']});
  assert.deepEqual(C.changesFor(1,'a',new Set(['14','08']),true),{traloi:1,text:'a',tep:['08','14'],gara:1,daKiemTra:1});
  assert.equal(C.MIN_EXT,206);
});
test('b445 hồ sơ chưa duyệt bảo lãnh thì không tích được tệp; chuyện cần quyết được báo',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  assert.match(C.sheetHtml({chat:'A'},{ma_trang_thai:'TPAX/TTHS/06'},new Set()),/disabled/);
  assert.match(C.hint({ai:{can_anh:true,tra_loi:'x'}}),/Cần anh quyết/);
});
test('b445 bong bóng được nạp và khởi động từ phần hồ sơ',()=>{
  const m=R('mobile.html');assert.ok(m.includes('tasco-tpax-chat.js?v=465-zalo-cloud'));assert.ok(m.includes('tasco-tpax-chat.css?v=459-tu-tra-loi'));
  assert.match(R('tasco-tpax-claims.js'),/TascoTpaxChat\?\.boot\(/);
});
test('b446 bong bóng kéo được: vị trí luôn nằm trong màn hình, nửa trên thì lời xem trước hiện phía dưới',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  assert.deepEqual(C.place(null,390,844),{side:'r',y:98,top:false});
  assert.deepEqual(C.place({side:'l',y:9999},390,844),{side:'l',y:728,top:true});
  assert.equal(C.place({side:'x',y:-50},390,844).y,16);
});
test('b447 danh sách: mỗi người một dòng, lọc và tìm theo tên, gara, biển số; không chèn được mã',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const at='2026-12-31T00:00:00Z',rows=[
    {id:3,chat:'A',nguoi:'Anh Minh',noi_dung:'<img>',so_hs:null,trang_thai:'moi',tao_luc:at},
    {id:2,chat:'A',nguoi:'Anh Minh',noi_dung:'cũ',so_hs:'s',trang_thai:'da_tra_loi',tao_luc:at},
    {id:1,chat:'B',nguoi:'Chị Hoa',noi_dung:'hỏi',tra_loi:'đáp',trang_thai:'da_tra_loi',tao_luc:at}];
  const l=C.inbox(rows,new Map([['s',{gara:'Gara Đông',bien_xe:'47A-000.11'}]]),new Map([[1,['08','14']]]));
  assert.equal(l.length,2);assert.equal(l[0].n,1);assert.equal(l[1].chip[0],'Đã gửi 2 tệp');assert.equal(l[1].text,'đáp');
  assert.equal(C.search(l,'cho','').length,1);assert.equal(C.search(l,'xong','')[0].q.chat,'B');
  for(const q of ['dong','47a00011','anh minh'])assert.equal(C.search(l,'all',q)[0].q.chat,'A',q);
  assert.ok(!C.listHtml(l,'all',true).includes('<img>'));
  assert.match(R('mobile.html'),/TascoTpaxChat\?\.openBox\(\)/);
});
test('b449 khung chat hiện tệp đã gửi trước lời nhắn',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const r={id:9,noi_dung:'hỏi',tra_loi:'đáp',so_hs:'s',tao_luc:'2026-12-31T00:00:00Z'};
  const h=C.historyHtml([r],new Map([[9,['08','14']]]),new Map([['s',{bien_xe:'47A-000.11'}]]));
  assert.equal(h.split('gc-sent').length,3);assert.ok(h.indexOf('gc-sent')<h.indexOf('đáp'));assert.match(h,/47A-000.11 · đã gửi/);
  assert.ok(!C.historyHtml([r]).includes('gc-sent'));
});
test('b450 khung chat hiện ảnh gara gửi, ẩn chữ [Hình ảnh]',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const r={id:1,noi_dung:'[Hình ảnh]',anh_gui:['a.jpg','b.jpg'],tao_luc:'2026-12-31T00:00:00Z'};
  const h=C.historyHtml([r],null,null,new Map([['a.jpg','https://x/a']]));
  assert.match(h,/data-gc-pic="https:\/\/x\/a"/);assert.ok(h.includes('<i></i>'));assert.ok(!h.includes('[Hình ảnh]'));
});
test('b452 thẻ cần báo, giờ tự gửi và cài đặt',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const now=new Date(2026,11,31,10,0).getTime(),b={id:1,so_hs:'S',loai:'pa',text:'x',tao_luc:new Date(now-6e4).toISOString()};
  const cfg={auto_gui:true,ev_pa:true,ev_bao_lanh:true,ev_tien_do:false,bat_luc:new Date(now-36e5).toISOString(),cho_phut:5,toi_da:20,gio_tu:'07:30',gio_den:'17:30'};
  assert.equal(C.autoAt(b,cfg,now),'Tự gửi lúc 10:04');
  assert.equal(C.autoAt(b,{...cfg,auto_gui:false},now),'');
  assert.equal(C.autoAt({...b,tao_luc:new Date(now-72e5).toISOString()},cfg,now),'');
  const h=C.baoCard({b,claim:{bien_xe:'47A-000.11'},text:'x',state:{k:'new',text:''},autoAt:''});
  assert.equal(h.split('<i>PDF</i>').length,2);assert.match(h,/data-gc-baosend="1"/);
  assert.match(C.cfgHtml({...cfg,auto_gui:false}),/aria-checked="false" data-gc-sw="auto_gui"/);
  assert.deepEqual(C.cfgPatch(cfg,'cho_phut'),{cho_phut:10});assert.deepEqual(C.cfgPatch(cfg,'gio'),{gio_tu:'07:00',gio_den:'19:00'});
});
test('b459 cổng tự trả lời: chỉ câu hỏi trạng thái rõ xe, AI chắc, câu soạn đúng bước và không có số tiền',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const now=new Date(2026,11,31,10,0).getTime(),at=new Date(now-6e4).toISOString();
  const cfg={auto_gui:true,tu_tra_loi:true,tu_chac:90,tu_kem_tep:true,tu_nghi_phut:30,toi_da:20,tu_bat_luc:new Date(now-36e5).toISOString()};
  const claim={so_hs:'S',bien_xe:'47B-231.27',trang_thai:'Chờ duyệt PASC',ma_trang_thai:'TPAX/TTHS/06'};
  const q={id:1,chat:'A',noi_dung:'Xe 47B23127 duyệt giá chưa em',bien_so:'47B23127',so_hs:'S',tao_luc:at,
    ai:{y_dinh:'duyet_gia',chac:96,gui_tep:false,tra_loi:'Dạ xe 47B23127 đang chờ duyệt phương án sửa chữa anh nhé, có kết quả em báo ạ.'}};
  const g=(o={})=>C.autoGate({q:{...q,...o.q,ai:{...q.ai,...o.ai}},claim:{...claim,...o.claim},cfg:{...cfg,...o.cfg},recent:o.recent,now});
  assert.deepEqual(g(),{ok:true,tep:[],chac:96,text:q.ai.tra_loi});
  assert.equal(g({cfg:{tu_tra_loi:false}}),null,'công tắc tắt thì không chấm');
  assert.equal(g({cfg:{auto_gui:false}}),null);
  const why=o=>g(o).ly_do;
  assert.match(why({ai:{y_dinh:'xac_nhan'}}),/không phải câu hỏi trạng thái/);
  assert.match(why({q:{noi_dung:'Xe 47B23127 báo giá 12 triệu sao duyệt 9 triệu'}}),/số tiền/);
  assert.match(why({q:{noi_dung:'Xe 47B23127 sao lại chưa duyệt'}}),/phàn nàn/);
  assert.match(why({q:{noi_dung:'Ok'}}),/biển số/,'tin "Ok" không được tự trả lời');
  assert.match(why({q:{anh_gui:['a.jpg']}}),/ảnh/);
  assert.match(why({claim:{bien_xe:'47A-111.11'}}),/khớp/);
  assert.match(why({ai:{can_anh:true}}),/cần anh quyết/);
  assert.match(why({ai:{gap:true}}),/gấp/);
  assert.match(why({ai:{chac:85}}),/chỉ chắc 85%/);
  assert.match(why({ai:{chac:undefined}}),/chưa chấm/);
  assert.match(why({ai:{tra_loi:'Dạ xe 47B23127 đã duyệt 9.000.000 đồng ạ'}}),/số tiền/);
  assert.match(why({ai:{tra_loi:'Dạ xe 47B23127 đang chờ duyệt phương án, 2 ngày nữa xong ạ'}}),/con số/);
  assert.match(why({ai:{tra_loi:'Dạ xe 47B23127 đang chờ duyệt phương án, ngày mai em báo ạ'}}),/hứa/);
  assert.match(why({ai:{tra_loi:'Dạ xe 47B23127 đã được duyệt bảo lãnh rồi ạ'}}),/chưa đúng bước/,'nói sai bước hồ sơ');
  assert.match(why({ai:{tra_loi:'Dạ xe này đang chờ duyệt phương án ạ'}}),/thiếu biển số/);
  assert.match(why({claim:{trang_thai:'Chờ duyệt HSBT'}}),/để anh trả lời/);
  assert.match(why({q:{tao_luc:new Date(now-72e5).toISOString()}}),/trước lúc bật/);
  assert.match(why({recent:{lastAt:new Date(now-6e5).toISOString()}}),/vừa tự trả lời/);
  assert.match(why({recent:{today:20}}),/đủ 20 tin/);
  /* đã duyệt bảo lãnh: kèm 2 tệp nếu gara chưa nhận; tắt kèm tệp mà câu soạn nói gửi kèm thì chờ */
  const bl={claim:{trang_thai:'Đã duyệt bảo lãnh',ma_trang_thai:'TPAX/TTHS/11'},ai:{gui_tep:true,tra_loi:'Dạ xe 47B23127 đã được duyệt bảo lãnh, em gửi kèm thông báo duyệt phương án và bảo lãnh ạ.'}};
  assert.deepEqual(g(bl).tep,['08','14']);
  assert.match(why({...bl,cfg:{tu_kem_tep:false}}),/gửi kèm tệp nhưng không kèm/);
});
test('b459 thẻ hẹn tự gửi, lý do chờ, cài đặt mới mặc định tắt và dấu tự trả lời',()=>{
  const C=require(path.join(root,'tasco-tpax-chat.js'));
  const now=new Date(2026,11,31,16,42).getTime(),q={id:1,bien_so:'47B23127',tu_gui_luc:new Date(now+192e3).toISOString(),trang_thai:'moi',ai:{chac:96,tra_loi:'<b>x'}};
  const h=C.pendHtml(q,{bien_xe:'47B23127'},{cho_phut:5},now);
  assert.match(h,/Sẽ tự gửi lúc 16:45/);assert.match(h,/data-gc-tuhuy/);assert.match(h,/data-gc-tugo/);assert.match(h,/AI chắc 96%/);assert.ok(!h.includes('<b>x'));
  assert.equal(C.ringOf(q.tu_gui_luc,{cho_phut:5},now).text,'3:12');
  assert.match(C.pendHtml(q,null,{cho_phut:5},now+3e5),/đang tự gửi[\s\S]*disabled/);
  assert.match(C.waitHtml('<i>'),/&lt;i&gt; nên không tự gửi/);
  const cfg={auto_gui:true,tu_tra_loi:false,tu_chac:90,tu_nghi_phut:30,gio_tu:'07:30',gio_den:'17:30',cho_phut:5,toi_da:20};
  const c=C.cfgHtml(cfg);
  assert.match(c,/aria-checked="false" data-gc-sw="tu_tra_loi"/);assert.match(c,/gc-bx is-off/);assert.ok(!c.includes('ev_tien_do'));
  assert.deepEqual(C.cfgPatch(cfg,'tu_chac'),{tu_chac:95});assert.deepEqual(C.cfgPatch(cfg,'tu_nghi_phut'),{tu_nghi_phut:60});
  assert.deepEqual(C.cfgPatch({...cfg,tu_kem_tep:true},'tu_kem_tep'),{tu_kem_tep:false});
  assert.equal(C.TU_EXT,214);
  const r={id:9,chat:'A',noi_dung:'hỏi',tra_loi:'đáp',trang_thai:'da_tra_loi',tao_luc:'2026-12-31T02:13:00Z'};
  assert.match(C.historyHtml([r],null,null,null,new Map([[9,{chac:97,at:'2026-12-31T02:13:00Z'}]])),/Tự trả lời<\/b> · AI chắc 97%/);
  assert.ok(!C.historyHtml([r]).includes('gc-auto'));
  const l=C.inbox([r],new Map(),new Map(),new Map([[9,{chac:97}]]));assert.deepEqual(l[0].chip,['Tự trả lời','a']);
  const p=C.inbox([{...q,chat:'B',noi_dung:'x',tao_luc:'2026-12-31T09:40:00Z'}],new Map(),new Map());assert.equal(p[0].chip[1],'a');assert.match(p[0].chip[0],/^Tự gửi /);
});
