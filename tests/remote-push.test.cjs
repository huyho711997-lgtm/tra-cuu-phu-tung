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
  const rows=[{ten:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',loai:'CHINH',so_id_doi_tuong:'2026',lh_nv:'VCX_MAIN'},{ten:'Kính chắn gió trước',hang_muc:'TPAX/HMTT/XCG/0100',loai:'CHINH',so_id_doi_tuong:'2026'}];
  const tpax={plate:'47A41545',cur:{gplx_so:'790123456789',gplx_hang:'',dangkiem_so:'KD-999',ten_lxe:'nguyen van a'},rows,ttHave:new Set(),object:{so_id_doi_tuong:'2026',lh_nv:'VCX_MAIN'},codes:new Map([['lop mam xe',{code:'TPAX/HMTT/XCG/0300',ten:'Lốp/Mâm xe'}]])};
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
  assert.equal(p.losses[0].match,'Cản trước');assert.equal(p.losses[0].state,'new');assert.equal(p.losses[0].code,'TPAX/HMTT/XCG/0497');
  assert.equal(p.losses[1].match,'');assert.equal(p.losses[1].state,'create');assert.equal(p.losses[1].code,'TPAX/HMTT/XCG/0300');assert.equal(p.losses[1].so_id_doi_tuong,'2026');
  assert.deepEqual(p.losses[2].photos,[],'chỉ nhận ảnh https');assert.equal(p.losses[2].state,'empty');
  assert.equal(p.overall.length,1);assert.equal(p.idcard.length,1);
  assert.deepEqual(p.warn,[]);
  const pk=P.picked(p,{'d:gplx':false,'l:1':false});
  assert.deepEqual(pk.losses.map(x=>x.name),['Cản trước']);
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

test('quá 6 ảnh một mục thì chỉ đẩy 6 ảnh đầu (báo ngay trong hàng, không thành cảnh báo chung)',()=>{
  const many={bienSo:'47A41545',hangMucYeuCauAnh:[{tenHangMuc:'GPLX',hinhAnhGarage:[1,2,3,4,5,6,7,8].map(i=>U('g'+i))}]};
  const p=P.plan({kase:many,vals:{},tpax:{},have:new Set()});
  assert.equal(p.docs[0].photos.length,6);assert.equal(p.docs[0].more,2);
  assert.ok(!p.warn.some(w=>/chỉ đẩy 6/.test(w)),'b115: cảnh báo 6 ảnh hiện thành chip trong hàng');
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
  assert.match(html,/const tpxBtn=\(r,cls\)=>[^\n]*data-rm="tpax"[^\n]*aria-disabled/,'nút chỉ trong chi tiết, khoá bằng aria-disabled để bấm vẫn báo lý do');
  const card=html.match(/function cardHtml\(r\)\{\n    const status=stOf\(r\)[\s\S]*?(?=\n  function listHtml\()/)?.[0]||'';
  assert.match(card,/rm-case-x[\s\S]*?rm-owner/,'thẻ giữ người tạo và mốc TPAX');
  assert.match(card,/Đã đẩy lên TPAX/);
  assert.doesNotMatch(card,/tpxBtn\(|data-rm="tpax"/,'danh sách không còn nút đẩy');
  assert.match(html,/isAdm\(\)\?tpxBtn\(r,'dt-btn rb-editb rm-tpx'\)/,'chi tiết giữ nút đẩy cho admin');
  assert.match(html,/detEl\.dataset\.id!==id\|\|!b\?\.closest\('\.rm-dv-ft'\)\|\|!detEl\.contains\(b\)/,'chỉ nút trong đúng hồ sơ mới mở bước duyệt');
  assert.match(card,/data-rm="open"[\s\S]*?role="progressbar"[\s\S]*?\+actions/,'giữ mở hồ sơ, tiến độ ảnh và mốc TPAX');
  assert.match(html,/\(\(can\|\|isAdm\(\)\)\?'<footer/,'chân màn chi tiết luôn có với người quản lý hồ sơ và admin');
  assert.match(html,/else if\(k==='status'\)statusSheet\(b\.dataset\.id\)/,'nút Chuyển trạng thái');
  assert.match(html,/body:JSON\.stringify\(\{trangThai:DONE,garageSubmittedAt:\{'\.sv':'timestamp'\}/,'chuyển sang Đã gửi xong chỉ dùng giá trị trạng thái webapp hiểu');
  assert.ok(!/trangThai:'Đã đẩy/.test(html),'không thêm giá trị trangThai mới');
  assert.match(js,/pushRemote,remotePushed\};/);
  assert.match(html,/\{const t=tpxState\(r\);if\(!t\.ok\)return toast\(t\.why\);\}/);
  assert.match(html,/else if\(k==='tpax'\)tpaxPush\(/);
  assert.match(js,/pushRemote,remotePushed\};/);
  assert.match(js,/insert\(\{kind,so_hs:so,changes:\{\.\.\.changes,src:'remote:'\+id,target\}\}\)/,'b128: mọi lệnh đẩy giao qua queue() đều kèm nguồn');
  assert.match(js,/queue\('doc_upload',\{k:d\.k,ma:d\.ma,label:d\.l,paths\}\)/);
  assert.match(js,/kind:'accident_edit',so_hs:so,changes:\{\.\.\.changes,src:'remote:'\+id,target\}/);
  assert.match(sw,/tasco-remote-push\.js\?v=/);
  assert.ok(!/gia-han-phien/.test(js));
  assert.match(js,/queue\('tt_photo',ch\)/);
  assert.match(js,/const ch=\{ten:x\.tpName\|\|x\.name,ten_goc:x\.name,hang_muc:x\.code,create:!x\.exists/);
});

test('ảnh tổn thất: hạng mục có sẵn, tạo mới, đã có ảnh, chưa biết mã, mức độ và phương án',()=>{
  const k={bienSo:'47A41545',hangMucYeuCauAnh:[
    {tenHangMuc:'Cản trước',phanLoai:'damages',hinhAnhGarage:[U('a')],mucDoHuHong:'Trầy xước, móp nhẹ',phuongAnDeXuat:'sua_chua'},
    {tenHangMuc:'Cản trước phải',phanLoai:'damages',hinhAnhGarage:[U('b')],mucDoHuHong:'Vỡ',phuongAnDeXuat:'thay_the'},
    {tenHangMuc:'Đèn pha trái',phanLoai:'damages',hinhAnhGarage:[U('c')]},
    {tenHangMuc:'Bộ phận lạ',phanLoai:'damages',hinhAnhGarage:[U('d')]}]};
  const rows=[{ten:'Cản trước',hang_muc:'TPAX/HMTT/XCG/0497',loai:'CHINH',so_id_doi_tuong:'99',lh_nv:'VCX_MAIN'},{ten:'Đèn pha trái',hang_muc:'TPAX/HMTT/XCG/0020',loai:'CHINH',so_id_doi_tuong:'99'}];
  const codes=P.codeBook([{ten:'Cản trước phải',hang_muc:'TPAX/HMTT/XCG/0498',loai:'CHINH'},{ten:'Cản trước  phải',hang_muc:'TPAX/HMTT/XCG/0498'},{ten:'Cản trước phải',hang_muc:'TPAX/HMTT/XCG/9999'},{ten:'Công sơn',hang_muc:'TPAX/HMTT/XCG/1371',loai:'PHU'}]);
  assert.deepEqual(codes.get('can truoc phai'),{code:'TPAX/HMTT/XCG/0498',ten:'Cản trước phải'});assert.equal(codes.get('cong son'),undefined);
  const p=P.plan({kase:k,vals:{},tpax:{rows,codes,object:{so_id_doi_tuong:'99',lh_nv:'VCX_MAIN'},ttHave:new Set(['TPAX/HMTT/XCG/0020'])},have:new Set(),pushed:{tt:new Set()}});
  const st=p.losses.map(x=>x.state);
  assert.deepEqual(st,['new','create','have','pick']);
  assert.deepEqual(p.losses[0].md,{code:'TPAX/MĐTT/04',l:'Xước'});assert.deepEqual(p.losses[0].pa,{code:'S',l:'Sửa chữa'});
  assert.deepEqual(p.losses[1].md,{code:'TPAX/MĐTT/09',l:'Vỡ'});assert.equal(p.losses[1].pa.code,'T');assert.equal(p.losses[1].exists,false);
  assert.equal(p.losses[1].match,'','không ghép "Cản trước phải" vào "Cản trước"');
  const p2=P.plan({kase:k,vals:{},tpax:{rows,codes,object:{}},have:null});
  assert.ok(p2.losses.every(x=>x.state==='unknown'),'chưa kiểm tra được ảnh TPAX thì không đẩy');
  const p3=P.plan({kase:k,vals:{},tpax:{rows:[],codes,object:{},ttHave:new Set()},have:new Set()});
  assert.equal(p3.losses[1].state,'noobj','không có đối tượng xe thì không tạo được');
  const p4=P.plan({kase:k,vals:{},tpax:{rows,codes,object:{so_id_doi_tuong:'99'},ttHave:new Set()},have:new Set(),pushed:{tt:new Set(['can truoc'])}});
  assert.equal(p4.losses[0].state,'pushed');
  assert.deepEqual([...P.ttHaveFromTpax([{loai:'TT',ma_file:'TPAX/HMTT/XCG/0020'},{loai:'TL',ma_file:'TPAX/GTTL/03'}])],['TPAX/HMTT/XCG/0020']);
  assert.deepEqual(P.mdOf('rách thủng'),P.mdOf('Rách/thủng'));assert.equal(P.mdOf(''),null);
});

test('b112: tên garage khác danh mục TPAX -> gợi ý / chọn tay; mục giấy tờ extension chưa nhận',()=>{
  const book=P.codeBook([{ten:'Cốp sau',hang_muc:'TPAX/HMTT/XCG/0011',loai:'CHINH'},{ten:'Ốp cốp sau',hang_muc:'TPAX/HMTT/XCG/0886'},{ten:'Lòng vè chắn trước phải',hang_muc:'TPAX/HMTT/XCG/1061'},{ten:'Cản trước phía dưới',hang_muc:'TPAX/HMTT/XCG/0600'},{ten:'Cản sau phải',hang_muc:'TPAX/HMTT/XCG/0700'}]);
  assert.deepEqual(P.suggest('Cửa cốp sau',book),{code:'TPAX/HMTT/XCG/0011',ten:'Cốp sau',sure:true});
  assert.deepEqual(P.suggest('Cản dưới phía trước',book),{code:'TPAX/HMTT/XCG/0600',ten:'Cản trước phía dưới',sure:true});
  assert.equal(P.suggest('Lòng vè bánh xe trước phải',book).sure,false);
  assert.deepEqual(P.suggest('Cản trên sau phải',book),{code:'TPAX/HMTT/XCG/0700',ten:'Cản sau phải',sure:false},'thiếu từ chỉ tầng (trên) chỉ là gợi ý');
  const k={bienSo:'48A30764',hangMucYeuCauAnh:[{tenHangMuc:'Cửa cốp sau',phanLoai:'damages',hinhAnhGarage:[U('a')]},{tenHangMuc:'Lòng vè bánh xe trước phải',phanLoai:'damages',hinhAnhGarage:[U('b')]},{tenHangMuc:'Cản trên sau phải',phanLoai:'damages',hinhAnhGarage:[U('c')]},{tenHangMuc:'Thông số lốp',hinhAnhGarage:[U('l')]}]};
  const p=P.plan({kase:k,vals:{},tpax:{rows:[],codes:book,object:{so_id_doi_tuong:'9',lh_nv:'VCX_MAIN'},ttHave:new Set()},have:new Set()});
  assert.deepEqual(p.losses.map(x=>x.state),['create','pick','pick']);
  assert.equal(p.losses[0].tpName,'Cốp sau');assert.equal(p.losses[0].guess,true);
  assert.equal(p.losses[1].hint.ten,'Lòng vè chắn trước phải');
  assert.equal(p.docs.find(d=>d.k==='lop').state,'nosupport','extension chỉ nhận 9 mục giấy tờ');
  let pk=P.picked(p,{});
  assert.deepEqual(pk.losses.map(x=>[x.ix,x.tpName]),[[0,'Cốp sau']]);
  pk=P.picked(p,{'lc:1':{code:'TPAX/HMTT/XCG/1061',ten:'Lòng vè chắn trước phải'},'l:0':false});
  assert.deepEqual(pk.losses.map(x=>[x.ix,x.code,x.state]),[[1,'TPAX/HMTT/XCG/1061','create']]);
  assert.equal(pk.docs.length,0);
});

test('b113: cua vè ≠ cửa; tầng trên/dưới chỉ gợi ý; thiếu nghiệp vụ thì không tạo hạng mục',()=>{
  const book=P.codeBook([{ten:'Cửa trước trái',hang_muc:'TPAX/HMTT/XCG/0100'},{ten:'Cua vè trước phải',hang_muc:'TPAX/HMTT/XCG/2874'},{ten:'Chắn bùn bánh xe trước trái',hang_muc:'TPAX/HMTT/XCG/1595'},{ten:'Cản sau phải',hang_muc:'TPAX/HMTT/XCG/0502'},{ten:'Bát cản sau phải',hang_muc:'TPAX/HMTT/XCG/1872'},{ten:'Ốp dưới cản sau',hang_muc:'TPAX/HMTT/XCG/2475'},{ten:'Cốp sau',hang_muc:'TPAX/HMTT/XCG/0011'}]);
  const a=P.suggest('Cua vè bánh xe trước trái',book);
  assert.notEqual(a&&a.ten,'Cửa trước trái','cua vè không được ghép vào cửa');
  assert.equal(a&&a.sure,false,'tên có thêm nhiều từ lạ thì chỉ gợi ý');
  assert.equal(P.suggest('Cửa trước trái',book).ten,'Cửa trước trái');
  assert.deepEqual(P.suggest('Cua ve truoc phai',book),{code:'TPAX/HMTT/XCG/2874',ten:'Cua vè trước phải',sure:true},'gõ không dấu vẫn khớp');
  assert.deepEqual(P.suggest('Cản dưới sau phải',book),{code:'TPAX/HMTT/XCG/0502',ten:'Cản sau phải',sure:false});
  assert.equal(P.suggest('Cản trước trái',book),null,'không gợi ý khi chỉ trùng từ vị trí');
  const k={hangMucYeuCauAnh:[{tenHangMuc:'Cốp sau',phanLoai:'damages',hinhAnhGarage:[U('a')]},{tenHangMuc:'Cản trên sau phải',phanLoai:'damages',hinhAnhGarage:[U('b')]}]};
  const p=P.plan({kase:k,vals:{},tpax:{rows:[],codes:book,object:{so_id_doi_tuong:'9',lh_nv:''},ttHave:new Set()},have:new Set()});
  assert.deepEqual(p.losses.map(x=>x.state),['noobj','pick'],'thiếu nghiệp vụ thì không gửi lệnh tạo hạng mục chắc chắn lỗi');
  assert.equal(P.picked(p,{'lc:1':{code:'TPAX/HMTT/XCG/0502',ten:'Cản sau phải'}}).losses.length,0);
  const q=P.plan({kase:k,vals:{},tpax:{rows:[],codes:book,object:{so_id_doi_tuong:'9',lh_nv:'VCX_MAIN'},ttHave:new Set()},have:new Set()});
  assert.deepEqual(q.losses.map(x=>x.state),['create','pick']);
  assert.deepEqual(P.picked(q,{'lc:1':{code:'TPAX/HMTT/XCG/0502',ten:'Cản sau phải'}}).losses.map(x=>[x.ix,x.code,x.lh_nv]),[[0,'TPAX/HMTT/XCG/0011','VCX_MAIN'],[1,'TPAX/HMTT/XCG/0502','VCX_MAIN']]);
});

test('b114: giao diện đồng bộ — nút Đẩy lên TPAX nền navy thắng luật nền xám cũ, chip trạng thái kính mờ',()=>{
  const fs=require('fs'),path=require('path');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
  assert.ok(/\.rm-ov\.rb-dov \.rm-dv-ft \.rm-dv-sub \.dt-btn\.rm-tpx\{[^}]*#14304f/.test(css),'nút chính navy, độ ưu tiên cao hơn .rm-ov.rb-dov .rb-ft .rb-editb');
  assert.ok(/\.rm-ov \.rm-st-chip\{[^}]*rgba\(255,255,255,\.12\)/.test(css)&&!/\.rm-ov \.rm-st-chip\{[^}]*font:inherit/.test(css),'chip trạng thái kính mờ, không kế thừa cỡ chữ to');
  assert.ok(/\.rm-tpx-done b\{[^}]*color:#fff/.test(css),'dải Đã đẩy lên TPAX đọc rõ trên nền navy');
  assert.ok(html.includes('rm-st-btn')&&html.includes(' mục\':\'\')')&&!html.includes("' lệnh'"),'nhãn dễ hiểu: "4 mục" thay "4 lệnh"');
});

test('b115: hạng mục đã đẩy nhận theo tên garage; TPAX đã có ảnh đúng mã thì bỏ qua',()=>{
  const book=P.codeBook([{ten:'Cốp sau',hang_muc:'TPAX/HMTT/XCG/0011'},{ten:'Cản trước phía dưới',hang_muc:'TPAX/HMTT/XCG/3637'}]);
  const k={hangMucYeuCauAnh:[{tenHangMuc:'Cửa cốp sau',phanLoai:'damages',hinhAnhGarage:[U('a')]},{tenHangMuc:'Cản dưới phía trước',phanLoai:'damages',hinhAnhGarage:[U('b')]}]};
  const obj={so_id_doi_tuong:'9',lh_nv:'VCX_MAIN'};
  const p=P.plan({kase:k,vals:{},tpax:{rows:[],codes:book,object:obj,ttHave:new Set(['TPAX/HMTT/XCG/3637'])},have:new Set(),pushed:{tt:new Set(['cua cop sau','cop sau'])}});
  assert.deepEqual(p.losses.map(x=>x.state),['pushed','have']);
  assert.equal(P.picked(p,{}).losses.length,0,'không đẩy lại');
});

test('b117: ô tìm hạng mục TPAX không lộ viền mặc định của trình duyệt',()=>{
  const fs=require('fs'),path=require('path');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  assert.ok(/\.tp-rp-pick \.tp-rp-ps input\{[^}]*border:0!important[^}]*outline:none!important/.test(css),'input trần, khung là .tp-rp-ps');
  assert.ok(/\.tp-rp-ps:focus-within\{[^}]*border-color:#1d6a86/.test(css),'viền nhấn màu thương hiệu khi gõ');
  assert.ok(/\.tp-rp-pick \.tp-rp-ps input\{[^}]*font-size:16px/.test(css),'16px để iPhone không tự phóng to');
});

test('b120: tiêu đề nhóm ảnh một hàng (icon · tên + "n hạng mục · n ảnh" · nút thu gọn)',()=>{
  const fs=require('fs'),path=require('path');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
  assert.ok(/\.rm-ov \.rm-photo-group-head\{display:flex;align-items:center/.test(css),'tiêu đề nhóm là một hàng flex');
  assert.ok(html.includes("' hạng mục · <span class=\"rm-pg-n"),'số ảnh nằm trong dòng phụ');
  assert.ok(/\.rm-ov \.rm-dtabs::before\{[^}]*background:var\(--ws-bg/.test(css),'thanh tab dính lấp khe phía trên');
});

test('b121: hai thẻ nhóm ảnh cùng kiểu icon (nền navy), Ảnh tổng thể có icon xe rõ',()=>{
  const fs=require('fs'),path=require('path');
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
  assert.ok(/\.rm-pg-i\.is-overall,[^{]*\{[^}]*color:#fff/.test(css),'Ảnh tổng thể cùng nền icon với Ảnh giám định chi tiết');
  assert.ok(html.includes('<circle cx="7" cy="17" r="2"/><path d="M9 17h6"/>'),'icon xe mới');
});

test('b122: mô tả hư hỏng theo danh mục TPAX — mã đã chọn được ưu tiên khi đẩy',()=>{
  const T=require('../tasco-tpax-items.js');
  assert.equal(T.MUC_DO_TPAX.length,18);
  assert.deepEqual(T.mucDo('Móp').c,'TPAX/MĐTT/05');
  assert.equal(T.mucDo('móp nhẹ').c,'TPAX/MĐTT/05','chữ garage khớp đúng một mục');
  assert.equal(T.mucDo('Móp, xước'),null,'nhiều mục thì không tự chọn');
  assert.equal(T.mucDo('bất kỳ','TPAX/MĐTT/13').l,'Ngấm nước');
  assert.deepEqual(P.mdOf('móp','TPAX/MĐTT/13'),{code:'TPAX/MĐTT/13',l:'Ngấm nước'},'mã đã chọn thắng chữ');
  const k={hangMucYeuCauAnh:[{tenHangMuc:'Cốp sau',phanLoai:'damages',hinhAnhGarage:[U('a')],mucDoHuHong:'Hư hỏng khác',mucDoMa:'TPAX/MĐTT/15'}]};
  const p=P.plan({kase:k,vals:{},tpax:{rows:[],codes:P.codeBook([{ten:'Cốp sau',hang_muc:'TPAX/HMTT/XCG/0011'}]),object:{so_id_doi_tuong:'9',lh_nv:'VCX_MAIN'},ttHave:new Set()},have:new Set()});
  assert.equal(p.losses[0].md.code,'TPAX/MĐTT/15');
});

test('sửa hạng mục giữ tên, ảnh đúng nhóm và vị trí mở trình xem',()=>{
  const vm=require('node:vm'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const block=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
  const ref={tenHangMuc:'Ốp cản trước',phanLoai:'damages'},other={tenHangMuc:'Cản trước',phanLoai:'damages'};
  const r={idCa:'case-demo',hangMucYeuCauAnh:[other,ref]};
  const images=Array.from({length:6},(_,i)=>U('op'+i));
  const group={key:'damages',label:'Ảnh tổn thất',images,items:[{name:other.tenHangMuc,ref:other,start:0,images:[U('can')]},{name:ref.tenHangMuc,ref,start:1,images}]};
  const env={I:{chev:'',ok:'',x:'<svg></svg>'},PGI:{},ico:p=>'<svg>'+p+'</svg>',esc:String,gThumb:x=>x,tpxLabel:n=>n,canManage:()=>true,TPX:()=>require('../tasco-tpax-items.js'),r,group,tpsHide:()=>{},paintHm:(id,key)=>{assert.equal(id,'case-demo');assert.equal(key,'1');}};
  vm.runInNewContext(block('  const HM_PLAN=','  function dvPics(')+block('  function galleryHtml(','  const photoZoom=')+block('  function mdPick(','  /* mô tả hư hỏng theo mức độ tổn thất của TPAX */')+
    '\n hmR=r; hmEdit={id:r.idCa,k:"1"}; out=galleryHtml([group],2);',env);
  const selected=env.out.slice(env.out.indexOf('data-hm-k="1"'));
  assert.match(selected,/<b>Ốp cản trước<\/b>[\s\S]*?data-photo-group="damages" data-photo-index="1"[\s\S]*?\/op0\.jpg[\s\S]*?data-photo-index="5"[\s\S]*?class="rm-hm-f"/);
  assert.match(selected,/data-hm="tenHangMuc" value="Ốp cản trước"/);
  assert.match(selected,/data-rm="hm-save" data-id="case-demo" data-k="1"/);
  assert.doesNotMatch(selected,/\/can\.jpg|data-rm="hm-edit"/);
  assert.match(selected,/data-rm="hm-name-clear" aria-label=/);
  assert.match(selected,/value="sua_chua" checked><b><svg>[\s\S]*?<span>Sửa chữa<\/span>/);
  ref.phuongAnDeXuat='thay_the';
  vm.runInNewContext('out=galleryHtml([group],2);',env);
  assert.match(env.out,/value="thay_the" checked><b><svg>[\s\S]*?<span>Thay thế<\/span>/);
  assert.doesNotMatch(env.out,/value="sua_chua" checked/);
  ref.tenHangMuc='';
  vm.runInNewContext('out=galleryHtml([group],2);',env);
  assert.match(env.out,/data-rm="hm-name-clear"[^>]* hidden>/);
  assert.match(env.out,/id="rmHmMatch" role="status" aria-live="polite"><\/small>/);
  const badge=name=>{env.name=name;return vm.runInNewContext('hmNameMatchHtml(name)',env);};
  assert.match(badge('CỐP SAU'),/is-muted.*chưa đối chiếu danh mục gốc/);
  const items=env.TPX();items.setMaster([{ma:'TPAX/HMTT/1',ten:'Cốp sau',scope:'car'},{ma:'TPAX/HMTT/2',ten:'Capo',scope:'car'}]);
  assert.match(badge('CỐP SAU'),/is-ok.*Đã khớp tên TPAX/);
  assert.match(badge('nắp capo'),/is-warn.*Tên TPAX gợi ý: <b>Capo<\/b>/);
  assert.doesNotMatch(badge('cốp'),/is-ok/,'biệt danh không được đánh dấu khớp nguyên tên');
  assert.match(badge('abc-không-có-trong-danh-mục-987'),/Chưa thấy tên/);
  items.clearMaster();env.TPX=()=>null;
  assert.match(badge('Cốp sau'),/Chưa tải được danh mục TPAX/);
  vm.runInNewContext(block('  function hmCancel(){','  async function hmSave(')+'\n hmCancel(); out=galleryHtml([group],2);',env);
  assert.doesNotMatch(env.out,/class="rm-hm-f"/);
  assert.equal(ref.phuongAnDeXuat,'thay_the','Hủy không lưu giá trị mặc định hoặc đổi hồ sơ');

});

test('b123: chống giật màn chi tiết — chỉ thay thẻ hạng mục, hoãn vẽ danh sách khi chi tiết mở, tpxLoad bỏ qua khi không đổi',()=>{
  const fs=require('fs'),path=require('path');
  const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8');
  assert.ok(html.includes('function paintHm(id,key)')&&html.includes("hmEdit=null;paintHm(id,k);"),'lưu hạng mục chỉ thay một thẻ');
  assert.ok(html.includes('if(detEl&&detEl.isConnected&&rows!==null&&host.querySelector(\'.rb-root\')){listDirty=true;return;}'),'hoãn vẽ danh sách khi chi tiết đang mở');
  assert.ok(html.includes('if(sig(m)===sig(tpxDone))return;'),'không vẽ lại khi mốc TPAX không đổi');
});

test('b124: tên hạng mục giấy tờ/tổng thể theo mục TPAX — hồ sơ mới dùng tên TPAX, hồ sơ cũ hiển thị theo tên TPAX',()=>{
  const fs=require('fs'),vm=require('node:vm'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const js=html.slice(html.indexOf('<script id="tascoRemote">'),html.indexOf('</script>',html.indexOf('<script id="tascoRemote">')));
  const pick=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
  const ctx={};vm.runInNewContext(pick('  const plain=','\n',0)+';'+pick('  const TPX_LBL=','  const arr=')+';this.f=tpxLabel;',ctx);
  const L=n=>ctx.f(n,'documents');
  assert.equal(L('Cà vẹt xe (2 mặt)'),'Đăng ký xe');assert.equal(L('Đăng ký xe (2 mặt)'),'Đăng ký xe');
  assert.equal(L('Giấy phép lái xe trên VNeID/VNeTraffic (có điểm)'),'Bằng lái xe');
  assert.equal(L('Sổ đăng kiểm xe'),'Đăng kiểm xe');assert.equal(ctx.f('Tem đăng kiểm xe','overall'),'Tem đăng kiểm');
  assert.equal(ctx.f('Số khung xe (VIN)','overall'),'Số khung');assert.equal(ctx.f('Thông số lốp','overall'),'Thông số lốp');
  assert.equal(L('Căn cước công dân (2 mặt)'),'Căn cước công dân (2 mặt)','TPAX không có mục CCCD: giữ tên');
  assert.equal(ctx.f('Hình ảnh tổng thể xe (4 góc chéo)','overall'),'Hình ảnh tổng thể xe (4 góc chéo)','TPAX không có mục ảnh tổng thể: giữ tên');
  assert.equal(ctx.f('Kính chắn gió trước','damages'),'Kính chắn gió trước','hạng mục tổn thất không đổi');
  assert.ok(js.includes("const TPL={full:['Đăng ký xe (2 mặt)','Giấy phép lái xe trên VNeID/VNeTraffic (có điểm)','Căn cước công dân (2 mặt)','Đăng kiểm xe','Hình ảnh tổng thể xe (4 góc chéo)','Tem đăng kiểm','Số khung','Thông số lốp']"),'bộ mẫu hồ sơ mới theo tên TPAX');
  const C=require('../tasco-remote-check.js');
  assert.equal(C.specOf('Đăng ký xe (2 mặt)').kind,'registration');assert.equal(C.specOf('Đăng kiểm xe').kind,'inspection');assert.equal(C.specOf('Tem đăng kiểm').kind,'sticker');assert.equal(C.specOf('Số khung').kind,'vin');
});

test('b126: hồ sơ mới theo tên TPAX vẫn khớp cách trang garage (webapp TASK-052) xếp nhóm theo tên',()=>{
  const fs=require('fs'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const full=html.match(/const TPL=\{full:\[([^\]]*)\]/)[1].split(',').map(x=>x.trim().replace(/^'|'$/g,''));
  /* quy tắc tên của webapp giam-dinh-xe (portal.js getCategoryGroupInfo, app-flow dùng không kèm phanLoai) */
  const nv=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
  const garage=n=>{const l=nv(n);if(!l.includes('tem dang kiem')&&['ca vet','giay phep','gplx','cccd','can cuoc','so dang kiem','dang ky xe','bang lai','dang kiem xe'].some(w=>l.includes(w)))return 'documents';if(['tong the','tem dang kiem','so khung','thong so lop','vin','4 goc cheo'].some(w=>l.includes(w)))return 'overall';return 'damages';};
  assert.deepEqual(full.map(garage),['documents','documents','documents','documents','overall','overall','overall','overall']);
  assert.ok(full.includes('Tem đăng kiểm')&&full.includes('Số khung'),'tên TPAX cho mục tổng thể');
});

test('gợi ý TPAX chọn bằng click, không chọn khi bắt đầu vuốt',()=>{
  const html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  assert.match(html,/addEventListener\('click',e=>\{const o=e\.target\.closest\?\.\('#rmTps \[data-tps\]'\);if\(o\)tpsPick/);
  assert.doesNotMatch(html,/addEventListener\('pointerdown'[^\n]*tpsPick/);
  assert.match(html,/\.rm-tps\{[^}]*touch-action:pan-y/);
});

test('ô ở sâu trong form có khoảng cuộn để hiện trên bàn phím',()=>{
  const vm=require('node:vm'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const src=html.slice(html.indexOf('  const rmKeyboardField='),html.indexOf('  const tpsEl='));
  const css=new Map(),classes=new Set(),pane={scrollTop:0,style:{setProperty:(k,v)=>css.set(k,v),removeProperty:k=>css.delete(k)},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},querySelector:()=>null,getBoundingClientRect:()=>({top:100,bottom:780})};
  const field={isConnected:true,matches:()=>true,closest:()=>pane,getBoundingClientRect:()=>({top:706-pane.scrollTop,bottom:748-pane.scrollTop})};
  const vv={height:485,offsetTop:24,width:390,offsetLeft:0};
  const env={window:{visualViewport:vv},innerHeight:844,innerWidth:390,document:{activeElement:field},getComputedStyle:()=>({paddingBottom:'18px'}),tpsFor:null,tpsInteracting:false};
  vm.runInNewContext(src+'\n rmKeepInputVisible();',env);
  assert.ok(classes.has('rm-kb-space'));
  assert.ok(field.getBoundingClientRect().bottom<=vv.offsetTop+vv.height-12);
  assert.equal(css.get('--rm-kb-cover'),'271px');
  env.document.activeElement=null;
  vm.runInNewContext('rmKeepInputVisible();',env);
  assert.equal(classes.size,0);
  assert.equal(css.size,0);
});

test('b127: tên mục TPAX cho thẻ Giấy tờ / Ảnh tổng thể và mục sẽ vào trên TPAX',()=>{
  const all=[...P.NAME_PICK.documents,...P.NAME_PICK.overall];
  assert.ok(all.length>=15);
  /* mọi tên trong danh sách chọn đều được nhận đúng loại khi đẩy */
  for(const x of P.NAME_PICK.documents){const c=P.classify({tenHangMuc:x.l,phanLoai:'documents'});assert.equal(c.type,'doc',x.l);}
  const ov=P.NAME_PICK.overall.map(x=>P.target({tenHangMuc:x.l,phanLoai:'overall'}));
  assert.deepEqual(ov.map(t=>t.l),['Ảnh toàn cảnh xe','Ảnh hiện trường','Tem đăng kiểm','Số khung','Số máy','Thông số lốp']);
  assert.deepEqual(ov.map(t=>t.push),[false,false,true,true,false,false]);
  assert.equal(P.target({tenHangMuc:'Đăng ký xe - Mặt sau',phanLoai:'documents'}).l,'Đăng ký xe');
  assert.equal(P.target({tenHangMuc:'Bằng lái xe - Mặt sau',phanLoai:'documents'}).l,'Bằng lái xe');
  assert.equal(P.target({tenHangMuc:'Đăng kiểm xe - Mặt sau',phanLoai:'documents'}).l,'Đăng kiểm xe');
  assert.equal(P.target({tenHangMuc:'Hình ảnh tổng thể xe (4 góc chéo)',phanLoai:'overall'}).l,'Ảnh toàn cảnh xe');
  assert.equal(P.target({tenHangMuc:'Căn cước công dân (2 mặt)',phanLoai:'documents'}).push,false);
  /* thẻ nhóm Giấy tờ mà TPAX không có mục: GĐV tải tay, không bao giờ thành hạng mục tổn thất */
  assert.equal(P.classify({tenHangMuc:'Giấy tờ khác',phanLoai:'documents'}).type,'idcard');
  assert.equal(P.classify({tenHangMuc:'Cản trước',phanLoai:'damages'}).type,'loss');
  assert.equal(P.classify({tenHangMuc:'Toàn cảnh, hiện trường'}).type,'overall');
  assert.ok(P.isTpaxName('Đăng ký xe - Mặt sau')&&P.isTpaxName('ảnh toàn cảnh xe')&&!P.isTpaxName('Hình ảnh tổng thể xe (4 góc chéo)'));
  assert.equal(P.isTpaxName('Toàn cảnh, hiện trường'),false,'b274: tên loại ảnh TC không còn là mục để chọn');
});

test('b127: app có nút Đổi tên cho thẻ Giấy tờ / Ảnh tổng thể, lưu cả phanLoai và tên gốc',()=>{
  const vm=require('node:vm'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const js=html.slice(html.indexOf('<script id="tascoRemote">'),html.indexOf('</script>',html.indexOf('<script id="tascoRemote">')));
  assert.match(js,/group\.key==='damages'\?hmHook\(ref\):dnHook\(ref,group\.key\)/);
  assert.match(js,/data-rm="hm-edit" data-id="'\+id\+'" data-k="'\+esc\(key\)\+'">Đổi tên<\/button>/);
  assert.match(js,/\[base\+'tenHangMuc'\]:ten,\[base\+'phanLoai'\]:cat,\.\.\.\(goc\?\{\[base\+'tenGoc'\]:goc\}:\{\}\)/);
  assert.match(js,/k==='dn-save'\)dnSave\(b\)/);
  assert.match(js,/id="rmDocs" data-dp="docs"/);
  /* tên đã đúng TPAX (kể cả "- Mặt sau") hiển thị nguyên văn */
  const pick=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
  const ctx={window:{TascoRemotePush:P}};vm.runInNewContext(pick('  const plain=','\n')+';'+pick('  const TPX_LBL=','  const arr=')+';this.f=tpxLabel;',ctx);
  assert.equal(ctx.f('Đăng ký xe - Mặt sau','documents'),'Đăng ký xe - Mặt sau');
  assert.equal(ctx.f('Cà vẹt xe (2 mặt)','documents'),'Đăng ký xe');
});

test('ẩn thanh thao tác chi tiết khi bàn phím mở, hiện lại khi bàn phím đóng',()=>{
  const vm=require('node:vm'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const a=html.indexOf('  let rmKbDetail=null'),b=html.indexOf('  function rmKeepInputVisible()',a);
  const classes=new Set(),vars=new Map();
  const detail={isConnected:true,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)},style:{setProperty:(k,v)=>vars.set(k,v),removeProperty:k=>vars.delete(k)}};
  const env={detail,inp:{isConnected:true,closest:()=>detail},innerWidth:390,innerHeight:844};
  vm.runInNewContext(html.slice(a,b)+'\n rmFitDetailKeyboard(inp,{top:0,bottom:844});',env);
  assert.equal(classes.size,0);
  vm.runInNewContext('rmFitDetailKeyboard(inp,{top:72,bottom:572});',env);
  assert.ok(classes.has('rm-kb-active'));assert.equal(vars.get('--rm-kb-top'),'72px');assert.equal(vars.get('--rm-kb-height'),'500px');
  vm.runInNewContext('rmFitDetailKeyboard(null,{top:72,bottom:572});',env);
  assert.ok(classes.has('rm-kb-active'),'đợi bàn phím thu lại rồi mới hiện thanh');
  vm.runInNewContext('rmFitDetailKeyboard(null,{top:0,bottom:844});',env);
  assert.equal(classes.size,0);assert.equal(vars.size,0);
  vm.runInNewContext('rmFitDetailKeyboard(inp,{top:0,bottom:844});innerHeight=510;rmFitDetailKeyboard(inp,{top:0,bottom:510});',env);
  assert.ok(classes.has('rm-kb-active'),'cả trường hợp app iOS co luôn layout');
  assert.match(html,/\.rm-ov\.rb-dov\.rm-kb-active \.rm-dv-ft\{display:none!important\}/);
});

test('chỉ nút trong hồ sơ đang mở mới đưa tới màn duyệt TPAX',async()=>{
  const vm=require('node:vm'),html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  const start=html.indexOf('  async function tpaxPush(id,b)'),end=html.indexOf('  async function reopen(id)',start);
  const calls=[],notes=[],r={idCa:'case-test'},b={closest:s=>s==='.rm-dv-ft',disabled:false};
  const env={calls,detEl:{isConnected:true,dataset:{id:'case-test'},contains:n=>n===b},fmRow:()=>r,isAdm:()=>true,tpxState:()=>({ok:true}),window:{TascoTpaxClaims:{pushRemote:value=>calls.push(value)}},dvOcrVals:()=>({}),toast:n=>notes.push(n)};
  vm.createContext(env);vm.runInContext(html.slice(start,end),env);
  await env.tpaxPush('other-case',b);
  await env.tpaxPush(r.idCa,{closest:()=>null});
  assert.equal(calls.length,0);
  env.tpxState=()=>({ok:false,why:'Chờ garage gửi xong'});
  await env.tpaxPush(r.idCa,b);assert.deepEqual(notes,['Chờ garage gửi xong']);
  env.tpxState=()=>({ok:true});
  await env.tpaxPush(r.idCa,b);assert.equal(calls.length,1);assert.equal(calls[0].id,r.idCa);
  env.detEl=null;await env.tpaxPush(r.idCa,b);assert.equal(calls.length,1);
});

test('b129: lỗi tab Hồ sơ giám định trên máy trung gian báo cách xử lý đủ câu; lỗi cùng lý do gom một dòng',()=>{
  const vm=require('node:vm'),js=fs.readFileSync(__dirname+'/../tasco-tpax-claims.js','utf8');
  const a=js.indexOf('  const RP_TAB_ERR='),b=js.indexOf('  /* jobs: Map(id',a);
  const ctx={};vm.runInNewContext(js.slice(a,b)+';this.msg=rpJobMsg;this.note=rpBadNote;',ctx);
  for(const raw of ['Chưa tìm được tab Hồ sơ giám định có đầy đủ chức năng lưu hạng mục. Không tải ảnh. Mở hồ sơ giám định trên máy trung gian rồi kiểm tra lại.','Trang TPAX chưa nạp hàm lưu hạng mục. Hãy mở một hồ sơ trên TPAX, vào Hồ sơ giám định rồi F5 và thử lại.']){
    const t=ctx.msg(raw,'TPAX/XCG-01/2026/0001759');
    assert.match(t,/mở hồ sơ TPAX\/XCG-01\/2026\/0001759 trên claim\.tpax\.vn, vào tab Hồ sơ giám định, nhấn F5, rồi bấm "Đẩy tiếp"/);
  }
  assert.equal(ctx.msg('Hạng mục đã có ảnh trên TPAX','x'),'Hạng mục đã có ảnh trên TPAX');
  assert.equal(ctx.note(['Cốp sau: Lỗi A','Cản sau trái: Lỗi A','Đèn hậu: Lỗi B']),'Lỗi A (2 mục: Cốp sau, Cản sau trái) · Đèn hậu: Lỗi B');
  assert.ok(!/txt:t\.slice\(0,90\)/.test(js),'không cắt lý do lỗi còn 90 ký tự');
});

test('b274: ảnh tổng thể 4 góc chéo của giám định vào mục "Ảnh toàn cảnh xe", ảnh hiện trường là mục riêng',()=>{
  /* tên mục khớp danh mục TPAX trong app: GTTL/58 và GTTL/51 (XE_SLOTS tab Tổn thất, khối Hiện trường b245) */
  const claims=fs.readFileSync(__dirname+'/../tasco-tpax-claims.js','utf8');
  assert.match(claims,/\{k:'tc',l:'Toàn cảnh',ten:'Ảnh toàn cảnh xe',ma:'58'\}/);
  assert.match(claims,/x\.ma_file==='TPAX\/GTTL\/51'/);
  assert.equal(P.OVERALL_L,'Ảnh toàn cảnh xe');assert.equal(P.SCENE_L,'Ảnh hiện trường');
  const t=n=>P.target({tenHangMuc:n,phanLoai:'overall'});
  for(const n of ['Hình ảnh tổng thể xe (4 góc chéo)','Ảnh tổng thể','Toàn cảnh xe','4 góc chéo','Toàn cảnh, hiện trường'])assert.equal(t(n).l,'Ảnh toàn cảnh xe',n);
  for(const n of ['Ảnh hiện trường','Hiện trường tai nạn']){assert.equal(P.classify({tenHangMuc:n}).type,'scene',n);assert.equal(t(n).l,'Ảnh hiện trường',n);}
  assert.equal(P.classify({tenHangMuc:'Toàn cảnh, hiện trường'}).type,'overall','tên cũ có "toàn cảnh" vẫn là ảnh toàn cảnh giám định');
  /* hồ sơ cũ đã lưu tên loại ảnh: hiện và chọn sẵn mục đúng */
  assert.equal(P.pickName('Toàn cảnh, hiện trường'),'Ảnh toàn cảnh xe');
  assert.equal(P.pickName('ảnh hiện trường'),'Ảnh hiện trường');
  assert.equal(P.pickName('Hình ảnh tổng thể xe (4 góc chéo)'),'');
  assert.ok(!P.NAME_PICK.overall.some(x=>x.l==='Toàn cảnh, hiện trường'));
  /* plan tách ảnh hiện trường khỏi ảnh tổng thể, cả hai GĐV tải tay */
  const U=x=>'https://res.cloudinary.com/x/'+x+'.jpg';
  const p=P.plan({kase:{hangMucYeuCauAnh:[{tenHangMuc:'Hình ảnh tổng thể xe (4 góc chéo)',phanLoai:'overall',hinhAnhGarage:[U('a'),U('b')]},{tenHangMuc:'Ảnh hiện trường',phanLoai:'overall',hinhAnhGarage:[U('c')]}]}});
  assert.equal(p.overall.length,1);assert.equal(p.scene.length,1);assert.equal(p.docs.length,0);assert.equal(p.losses.length,0);
  /* app: nhãn và ô chọn dùng pickName, màn đẩy liệt kê ảnh hiện trường */
  const html=fs.readFileSync(__dirname+'/../mobile.html','utf8');
  assert.ok(html.includes("window.TascoRemotePush?.pickName?.(name);if(pk)return pk;"));
  assert.ok(html.includes("pk=(P&&P.pickName&&P.pickName(name))||name,cur=list.find(x=>plain(x.l)===plain(pk))||null"));
  assert.ok(claims.includes("const other=[...p.overall,...(p.scene||[]),...p.idcard]"));
  assert.ok(!/vào nhóm “Toàn cảnh, hiện trường”/.test(claims));
});
