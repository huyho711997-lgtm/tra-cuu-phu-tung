'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../tasco-tpax-items.js'),P=require('../tasco-remote-push.js');
const make=(ten,ma,scope='car',loai='CHINH')=>({ten,ma:'TPAX/HMTT/'+ma,scope,list:'hang_muc_chinh',loai});
test('master danh mục có tên mới, giữ dấu, tìm từ khóa cả tên chính và phụ',()=>{
 const rows=[make('Ốp trụ hông sau bên trái','100001'),make('Đèn cản sau','100002'),make('Đen cản sau','100003'),make('Vè sau trái','100004'),make('Gioăng cửa','100005','car','PHU'),make('Chi tiết xe máy','100006','motorcycle')];
 assert.equal(T.canon('Ốp trụ hông sau bên trái'),null);
 assert.equal(T.setMaster(rows),5);
 assert.equal(T.canon('Ốp trụ hông sau bên trái'),'Ốp trụ hông sau bên trái');
 assert.equal(T.search('op tru hong sau')[0].t,'Ốp trụ hông sau bên trái');
 assert.equal(T.canon('Đèn cản sau'),'Đèn cản sau');assert.equal(T.canon('Đen cản sau'),'Đen cản sau');
 assert.equal(T.canon('den can sau'),null);
 assert.equal(T.search('vè sau trái')[0].t,'Vè sau trái');
 assert.equal(T.canon('Gioăng cửa'),'Gioăng cửa');assert.equal(T.canon('Chi tiết xe máy'),null);
 assert.equal(T.canon('Tai xe trái'),null,'tên lịch sử không được coi là danh mục khi đã tải master');
 assert.equal(T.setMaster([]),0);assert.equal(T.masterSize,5);
});
test('mã hạng mục dùng danh mục trực tiếp; phân biệt phụ và xe máy; tên trùng mã không tự chọn',()=>{
 const rows=[make('Ốp trụ hông sau bên trái','100001'),make('Gioăng cửa','100002','car','PHU'),make('Xe máy','100003','motorcycle'),make('Đèn cản sau','100004'),make('Đen cản sau','100005')];
 const m=P.masterCodeBook(rows);
 assert.equal(m.get(P.norm('Ốp trụ hông sau bên trái'))?.code||[...m.values()].find(x=>x.ten===rows[0].ten).code,rows[0].ma);
 assert.equal([...m.values()].some(x=>x.ten==='Gioăng cửa'||x.ten==='Xe máy'),false);
 assert.equal([...m.values()].filter(x=>x.ambiguous).length,2);
 assert.equal(P.suggest('den can sau',m),null);
});
test('relay đọc đủ 9 nhóm giống extension, không lấy dữ liệu hồ sơ hoặc token, loại toàn cảnh',()=>{
 const src=fs.readFileSync('tools/tpax-item-catalog/relay.js','utf8');
 const common=Array.from({length:110},(_,i)=>({ma:'TPAX/HMTT/'+i,ten:'Hạng '+i,loai:'CHINH',token:'do-not-copy'}));
 const context={objDanhMuc:{hang_muc_chinh:common,hang_muc_xe:common,hang_muc_phu:[{ma:'P1',ten:'Ốp trụ hông sau bên trái',loai:'PHU'}],hang_muc_chinh_xe_may:[{ma:'M1',ten:'Vè xe máy'}],hang_muc_tnds_ts:[{ma:'T1',ten:'Tường'}]},JSON};
 vm.createContext(context);vm.runInContext(src,context);
 const r=context.readItemCatalogInTab();
 assert.equal(r.items.length,113);assert.ok(r.items.some(x=>x.ten==='Ốp trụ hông sau bên trái'));
 assert.ok(r.items.every(x=>!('token' in x)));
 context.objDanhMuc={hang_muc_chinh:[{ma:'P1',ten:'Ốp'}]};assert.equal(context.readItemCatalogInTab(),null);
});
test('app tải master qua quyền sẵn có; làm mới gợi ý và badge đang focus',()=>{
 const html=fs.readFileSync('mobile.html','utf8');
 assert.match(html,/eq\('k','hang_muc_ton_that'\)/);
 assert.match(html,/tpxRefresh\(\)\.then\(changed=>/);
 assert.match(html,/if\(!T.masterSize\)return/);
});
test('tên ghép không có nguyên văn: gợi ý từ danh mục, không tự đổi trái thành phải',()=>{
 T.setMaster([make('Ốp trụ hông sau phải','1'),make('Ốp trụ C trên trái','2'),make('Ốp hông xe trái','3'),make('Trụ hông xe trái','4'),make('Ốp trụ cửa trái','5'),make('Ốp trụ hông trước trái','6'),make('Ốp khung kính cột C cửa sau trái','7')]);
 const q='Ốp trụ hông sau bên trái',results=T.search(q,{limit:10});
 assert.equal(T.canon(q),null);assert.ok(results.length>=3);
 assert.ok(results.every(r=>r.near&&/trái/i.test(r.t)&&!/phải|trước/i.test(r.t)));
 assert.ok(results.some(r=>r.t==='Ốp trụ C trên trái'));
 assert.ok(results.some(r=>r.t==='Ốp hông xe trái'));
});
