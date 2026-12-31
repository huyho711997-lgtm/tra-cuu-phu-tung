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
  const m=R('mobile.html');assert.ok(m.includes('tasco-tpax-chat.js?v=452-tu-gui'));assert.ok(m.includes('tasco-tpax-chat.css?v=452-tu-gui'));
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
