const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const P=require('../tasco-remote-push.js');

const U=n=>'https://res.cloudinary.com/demo/image/upload/v1/case/'+n+'.jpg';
const kase={
  bienSo:'47A-415.45',tenGara:'Gara Toàn Thắng',trangThai:'Đã điền',
  thongTinVuTonThat:{maVuTonThat:' tpax/xcg-01/2026/0008865 '},
  hangMucYeuCauAnh:[
    {tenHangMuc:'Cà vẹt xe (2 mặt)',phanLoai:'documents',hinhAnhGarage:[U('cv1'),U('cv2')]},
    {tenHangMuc:'Giấy phép lái xe trên VNeID/VNeTraffic (có điểm)',phanLoai:'documents',hinhAnhGarage:[U('gp1')]},
    {tenHangMuc:'Căn cước công dân (2 mặt)',phanLoai:'documents',hinhAnhGarage:[U('cc1')]},
    {tenHangMuc:'Sổ đăng kiểm xe',phanLoai:'documents',hinhAnhGarage:{a:U('dk1')}},
    {tenHangMuc:'Hình ảnh tổng thể xe (4 góc chéo)',phanLoai:'overall',hinhAnhGarage:[U('t1'),U('t2')]},
    {tenHangMuc:'Tem đăng kiểm xe',phanLoai:'overall',hinhAnhGarage:[U('tem')]},
    {tenHangMuc:'Số khung xe (VIN)',phanLoai:'overall',hinhAnhGarage:[U('vin')]},
    {tenHangMuc:'Thông số lốp',phanLoai:'overall',hinhAnhGarage:[]},
    {tenHangMuc:'Cản trước',phanLoai:'damages',hinhAnhGarage:[U('c1'),U('c2')]},
    {tenHangMuc:'Lốp/Mâm xe',phanLoai:'damages',hinhAnhGarage:[U('l1')]},
    {tenHangMuc:'Đèn pha trái',phanLoai:'damages',hinhAnhGarage:['javascript:alert(1)']}
  ]};

test('hạng mục garage được ghép đúng mục giấy tờ TPAX',()=>{
  const c=n=>P.classify({tenHangMuc:n});
  assert.deepEqual(c('Cà vẹt xe (2 mặt)'),{type:'doc',k:'dkx'});
  assert.deepEqual(c('Giấy phép lái xe trên VNeID/VNeTraffic (có điểm)'),{type:'doc',k:'gplx'});
  assert.deepEqual(c('Sổ đăng kiểm xe'),{type:'doc',k:'dk'});
  assert.deepEqual(c('Tem đăng kiểm xe'),{type:'doc',k:'tem'});
  assert.deepEqual(c('Số khung xe (VIN)'),{type:'doc',k:'sk'});
  assert.deepEqual(c('Thông số lốp'),{type:'doc',k:'lop'});
  assert.deepEqual(c('Giấy chứng nhận bảo hiểm'),{type:'doc',k:'gcn'});
  assert.deepEqual(c('Báo giá sửa chữa'),{type:'doc',k:'bg'});
  assert.deepEqual(c('Thông báo tai nạn'),{type:'doc',k:'tb'});
  assert.deepEqual(c('Biên bản giám định'),{type:'doc',k:'bb'});
  assert.equal(c('Căn cước công dân (2 mặt)').type,'idcard');
  assert.equal(c('Hình ảnh tổng thể xe (4 góc chéo)').type,'overall');
  assert.equal(c('Lốp/Mâm xe').type,'loss');
  assert.equal(c('Cản trước').type,'loss');
  assert.equal(c('Cụm gương chiếu hậu trái').type,'loss');
});

test('số hồ sơ TPAX lấy từ Mã vụ tổn thất, sai dạng thì bỏ',()=>{
  assert.equal(P.soOf(kase),'TPAX/XCG-01/2026/0008865');
  assert.equal(P.soOf({thongTinVuTonThat:{maVuTonThat:'VTT-123'}}),'');
  assert.equal(P.soOf({}),'');
  assert.ok(P.samePlate('47A-415.45','47a41545'));
  assert.ok(!P.samePlate('47A-415.45','47A-415.46'));
});

test('chuẩn hoá giá trị theo ô TPAX',()=>{
  assert.equal(P.norm('gplx_so','7901 2345 6789'),'790123456789');
  assert.equal(P.norm('gplx_hang','Hạng b2'),'B2');
  assert.equal(P.norm('gplx_hang','B 2'),'B2');
  assert.equal(P.norm('gplx_hang','X9'),'');
  assert.equal(P.norm('gplx_het_han','2030-03-05'),'05/03/2030');
  assert.equal(P.norm('dangkiem_hieu_luc','ngày 15 tháng 1 năm 2026'),'15/01/2026');
  assert.equal(P.norm('dangkiem_het_han','31/02/2027'),'');
  assert.equal(P.norm('dthoai_lxe','+84 905.123.456'),'0905123456');
  assert.equal(P.norm('ten_lxe','—'),'');
  assert.equal(P.norm('dangkiem_so','VA 4076673'),'VA4076673');
});

test('kế hoạch: chỉ đẩy giấy tờ TPAX chưa có, không ghi đè ô đã có',()=>{
  const vals={gplxSo:'790123456789',gplxHang:'B2',gplxFrom:'01/02/2020',gplxTo:'01/02/2030',dkSo:'VA4076673',dkFrom:'15/01/2026',dkTo:'14/01/2028',driver:'Nguyễn Văn A'};
  const tpax={plate:'47A41545',cur:{gplx_so:'790123456789',gplx_hang:'',dangkiem_so:'KD-999',ten_lxe:'nguyen van a'},items:['Cản trước','Kính chắn gió trước']};
  const have=new Set(['dk']);
  const p=P.plan({kase,vals,tpax,have,pushed:{docs:new Set(['sk']),fields:new Set()}});
  const st=Object.fromEntries(p.docs.map(d=>[d.k,d.state]));
  assert.deepEqual(st,{gplx:'new',dkx:'new',tem:'new',dk:'have',sk:'pushed',lop:'empty'});
  assert.equal(p.docs.find(d=>d.k==='dkx').ma,'TPAX/GTTL/04');
  assert.deepEqual(p.docs.find(d=>d.k==='dkx').photos,[U('cv1'),U('cv2')]);
  assert.deepEqual(p.docs.find(d=>d.k==='dk').photos,[U('dk1')]);
  const fs_=Object.fromEntries(p.fields.map(f=>[f.key,f.state]));
  assert.equal(fs_.gplx_so,'same');
  assert.equal(fs_.gplx_hang,'new');
  assert.equal(fs_.dangkiem_so,'diff');
  assert.equal(fs_.ten_lxe,'same');
  assert.equal(fs_.dangkiem_hieu_luc,'new');
  assert.equal(p.losses.length,3);
  assert.equal(p.losses[0].match,'Cản trước');
  assert.equal(p.losses[1].match,'');
  assert.deepEqual(p.losses[2].photos,[],'chỉ nhận ảnh https');
  assert.equal(p.overall.length,1);assert.equal(p.idcard.length,1);
  assert.deepEqual(p.warn,[]);
  const pk=P.picked(p,{'d:gplx':false});
  assert.deepEqual(pk.docs.map(d=>d.k),['dkx','tem']);
  assert.ok(pk.fields.every(f=>f.state==='new'));
  assert.ok(!pk.fields.some(f=>f.key==='dangkiem_so'),'ô TPAX đã có giá trị khác thì không ghi đè');
});

test('kế hoạch: chưa kiểm tra được TPAX thì không đề xuất đẩy giấy tờ; ngày vô lý bị loại; biển số lệch thì cảnh báo',()=>{
  const p=P.plan({kase,vals:{gplxFrom:'01/02/2099',dkFrom:'15/01/2026',dkTo:'14/01/2025'},tpax:{plate:'47A99999',cur:{}},have:null});
  assert.ok(p.docs.filter(d=>d.photos.length).every(d=>d.state==='unknown'));
  assert.equal(P.picked(p,{}).docs.length,0);
  const st=Object.fromEntries(p.fields.map(f=>[f.key,f.state]));
  assert.equal(st.gplx_hieu_luc,'bad');assert.equal(st.dangkiem_het_han,'bad');assert.equal(st.dangkiem_hieu_luc,'new');
  assert.match(p.warn.join(' '),/khác biển số/);
});

test('quá 6 ảnh một mục thì chỉ đẩy 6 ảnh đầu và báo',()=>{
  const many={bienSo:'47A41545',hangMucYeuCauAnh:[{tenHangMuc:'GPLX',hinhAnhGarage:[1,2,3,4,5,6,7,8].map(i=>U('g'+i))}]};
  const p=P.plan({kase:many,vals:{},tpax:{},have:new Set()});
  assert.equal(p.docs[0].photos.length,6);assert.equal(p.docs[0].more,2);
  assert.match(p.warn[0],/chỉ đẩy 6/);
});

test('mục đã có trên TPAX nhận theo mã ảnh hoặc tên nhóm ảnh',()=>{
  const have=P.haveFromTpax([
    {loai:'TL',ma_file:'TPAX/GTTL/03-1',nhom_anh:'Bằng lái xe - Mặt sau'},
    {loai:'CPL',ma_file:'',nhom_anh:'Đăng ký xe'},
    {loai:'TC',ma_file:'TPAX/GTTL/51',nhom_anh:'Ảnh hiện trường'},
    {loai:'TT',ma_file:'TPAX/HMTT/XCG/3653',nhom_anh:'Cản trước'},
    {loai:'TL',ma_file:'TPAX/GTTL/17',nhom_anh:'Tem đăng kiểm'}]);
  assert.deepEqual([...have].sort(),['dkx','gplx','tem']);
});

test('máy trung gian: cần báo về trong 10 phút và đang mở TPAX',()=>{
  const now=Date.parse('2026-12-21T07:00:00Z'),ago=m=>new Date(now-m*60000).toISOString();
  const devs=[{id:'a',name:'DESKTOP-C297LUE',last_seen:ago(2),tpax_open:true},{id:'b',name:'Máy cũ',last_seen:ago(90),tpax_open:true}];
  assert.deepEqual(P.relayState(devs,'a',now),{ok:true,name:'DESKTOP-C297LUE',why:''});
  assert.equal(P.relayState(devs,'b',now).ok,false);
  assert.match(P.relayState(devs,'b',now).why,/không hoạt động/);
  assert.match(P.relayState([{id:'a',name:'X',last_seen:ago(1),tpax_open:false}],'a',now).why,/chưa mở tab claim\.tpax\.vn/);
  assert.equal(P.relayState(devs,'',now).name,'DESKTOP-C297LUE');
  assert.match(P.relayState([],'',now).why,/Chưa có máy/);
  assert.match(P.relayState(devs,'zz',now).why,/chưa báo lên/);
});

test('app nạp mô-đun, nút chỉ cho admin ở hồ sơ đã xong, lệnh ghi kèm nguồn để chống trùng',()=>{
  const html=fs.readFileSync(__dirname+'/../mobile.html','utf8'),js=fs.readFileSync(__dirname+'/../tasco-tpax-claims.js','utf8'),sw=fs.readFileSync(__dirname+'/../sw.js','utf8');
  assert.ok(html.indexOf('tasco-remote-push.js?v=')>0&&html.indexOf('tasco-remote-push.js?v=')<html.indexOf('tasco-tpax-claims.js?v='));
  assert.match(html,/done&&can\?[^\n]*isAdm\(\)&&window\.TascoTpaxClaims\?\.pushRemote\?[^\n]*data-rm="tpax"/);
  assert.match(html,/else if\(k==='tpax'\)tpaxPush\(/);
  assert.match(js,/pushRemote\};/);
  assert.match(js,/kind:'doc_upload',so_hs:so,changes:\{k:d\.k,ma:d\.ma,label:d\.l,paths,src:'remote:'\+id\}/);
  assert.match(js,/kind:'accident_edit',so_hs:so,changes:\{\.\.\.changes,src:'remote:'\+id\}/);
  assert.match(sw,/tasco-remote-push\.js\?v=/);
  assert.ok(!/gia-han-phien/.test(js));
});
