const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const page = fs.readFileSync('mobile.html', 'utf8');
const script = page.split('<script id="tascoRemote">')[1].split('</script>')[0];
const env = vm.createContext({window:{},document:{addEventListener(){}}});
vm.runInContext(script.replace('return {paint,reset,create};','return {photoGeometry,photoZoom,photoKey,photoDirection,paperType,category,paperComparison,mergeScannedItem};'),env);
const fit = (...args) => Object.fromEntries(Object.entries(env.window.TascoRemote.photoGeometry(...args)).map(([key,value]) => [key, Math.round(value)]));

test('ảnh giấy tờ xoay 90 độ vừa khung dọc hoặc ngang, không cắt góc',()=>{
    assert.deepEqual(fit(600,1200,320,600,0,1),{w:300,h:600,canvasWidth:320,canvasHeight:600});
    assert.deepEqual(fit(600,1200,320,600,1,1),{w:160,h:320,canvasWidth:320,canvasHeight:600});
    assert.deepEqual(fit(1200,600,700,230,1,1),{w:230,h:115,canvasWidth:700,canvasHeight:230});
    assert.deepEqual(fit(1200,600,700,230,3,1),fit(1200,600,700,230,1,1));
    assert.deepEqual(fit(1200,600,700,230,2,1),fit(1200,600,700,230,0,1));
});
test('phóng ảnh sau khi xoay vẫn cuộn được tới toàn bộ mép ảnh',()=>{
    assert.deepEqual(fit(600,1200,320,600,1,2),{w:320,h:640,canvasWidth:640,canvasHeight:600});
    assert.deepEqual(fit(1200,600,320,620,1,2),{w:1240,h:620,canvasWidth:620,canvasHeight:1240});
    assert.deepEqual(fit(600,1200,320,600,0,2),{w:600,h:1200,canvasWidth:600,canvasHeight:1200});
});

const viewer=env.window.TascoRemote, copy=value=>JSON.parse(JSON.stringify(value));
test('hướng được nhận diện theo ảnh và chỉ nhận đúng bốn góc cùng trạng thái lật',()=>{
    const first=viewer.photoKey('https://example.invalid/front.jpg');
    assert.match(first,/^p[a-z0-9]+_[a-z0-9]+_\d+$/);
    assert.equal(viewer.photoKey('https://example.invalid/front.jpg'),first);
    assert.notEqual(viewer.photoKey('https://example.invalid/back.jpg'),first);
    assert.deepEqual(copy(viewer.photoDirection({turns:3,flipped:true})),{turns:3,flipped:true});
    assert.deepEqual(copy(viewer.photoDirection({turns:-1,flipped:'true'})),{turns:0,flipped:false});
});
test('đối chiếu GPLX dùng trường đã lưu của hồ sơ, tôn trọng sửa và xoá tay',()=>{
    assert.equal(viewer.paperType('Giấy phép lái xe (2 mặt)'),'gplx');
    assert.equal(viewer.paperType('GPLX mặt sau'),'gplx');
    assert.equal(viewer.paperType('Cà vẹt xe (2 mặt)'),'cavet');
    const row={thongTinTaiNan:{gplxHang:'C',_xoa:{gplxTo:true}},thongTinGiayTo:{truong:{driver:'Lái xe mẫu',gplxSo:'GPLX-MẪU',gplxHang:'B',gplxTo:'01/01/2030',owner:'Không liên quan'}}};
    assert.deepEqual(copy(viewer.paperComparison(row,"gplx").fields),[['Họ tên lái xe','Lái xe mẫu'],['Số GPLX','GPLX-MẪU'],['Hạng','C']]);
});
test('OCR hạng mục thay kết quả theo nguồn ảnh, giữ giấy tờ khác và không đánh dấu ảnh lỗi là đã đọc',()=>{
    const a='reg.jpg',b='license-front.jpg',c='license-back.jpg';
    const AN={
      urlKey:url=>'k:'+url,signature:urls=>urls.join('|'),
      slimDocs:docs=>docs,
      mapDocs:docs=>Object.assign({loaiHinh:{}},...docs.map(d=>d.loai==='gplx'?{gplxSo:d.so_giay}:d.loai==='ca_vet'?{owner:d.ho_ten}:{})),
      mergeOcrDocs:(old,fresh,imgs,all)=>[...old,...fresh.map(d=>({...d,src:'k:'+imgs[d.anh-1]}))]
        .map(d=>({...d,anh:all.indexOf(d.src?.slice(2))+1})).sort((a,b)=>a.anh-b.anh)
    };
    const prior={sig:AN.signature([a,b,c]),srcs:[AN.urlKey(a),AN.urlKey(b)],docs:[{loai:'ca_vet',anh:1,ho_ten:'Chủ xe mẫu'},{loai:'gplx',anh:2,so_giay:'CŨ'}],truong:{owner:'Chủ xe mẫu',gplxSo:'CŨ',loaiHinh:{vcx:true}}};
    const {read,count}=viewer.mergeScannedItem(AN,prior,[[{loai:'gplx',anh:9,so_giay:'MỚI'}],null],[b,c],[a,b,c],'mẫu');
    assert.equal(count,1);
    assert.equal(read.truong.owner,'Chủ xe mẫu');
    assert.equal(read.truong.gplxSo,'MỚI');
    assert.equal(read.truong.loaiHinh.vcx,true);
    assert.deepEqual(copy(read.docs.map(d=>[d.loai,d.anh,d.src])),[['ca_vet',1,AN.urlKey(a)],['gplx',2,AN.urlKey(b)]]);
    assert.equal(read.srcs.includes(AN.urlKey(c)),false);
    assert.equal(read.sig,'');
    assert.equal(prior.truong.gplxSo,'CŨ');
});

test('trình xem tách riêng kết quả đăng kiểm, cà vẹt và GCN bảo hiểm',()=>{
    const row={thongTinGiayTo:{truong:{
      driver:'Lái xe mẫu',gplxSo:'GPLX-MẪU',
      owner:'Chủ xe mẫu',plate:'T-000',vin:'VIN-MẪU',soMay:'MÁY-MẪU',
      dkSo:'ĐK-MẪU',dkFrom:'01/12/2026',dkTo:'01/12/2027',
      bhBbSo:'BB-MẪU',bhBbFrom:'02/12/2026',bhTnSo:'TN-MẪU',bhTnTo:'02/12/2027'
    }},thongTinTaiNan:{dkSo:'ĐK ĐÃ SỬA',_xoa:{bhBbFrom:true}}};
    const dk=copy(viewer.paperComparison(row,'dangkiem'));
    assert.equal(dk.title,'Đăng kiểm trong hồ sơ');
    assert.deepEqual(dk.fields,[['Số đăng kiểm','ĐK ĐÃ SỬA'],['Hiệu lực từ','01/12/2026'],['Hiệu lực đến','01/12/2027']]);
    const reg=copy(viewer.paperComparison(row,'cavet'));
    assert.equal(reg.title,'Cà vẹt xe trong hồ sơ');
    assert.deepEqual(reg.fields,[['Chủ xe','Chủ xe mẫu'],['Biển số','T-000'],['Số khung','VIN-MẪU'],['Số máy','MÁY-MẪU']]);
    const insurance=copy(viewer.paperComparison(row,'gcnbaohiem'));
    assert.equal(insurance.title,'GCN bảo hiểm trong hồ sơ');
    assert.deepEqual(insurance.fields,[['Số GCN bắt buộc','BB-MẪU'],['Số GCN tự nguyện','TN-MẪU'],['Tự nguyện đến','02/12/2027']]);
    assert.equal(viewer.paperComparison({bienSo:'T-000',thongTinVuTonThat:{chuXe:'Chủ xe mẫu'}},'cavet'),null);
    assert.equal(viewer.paperComparison(row,'cccd'),null);
});
test('phân loại được tên khác của ba loại giấy tờ và giữ tem đăng kiểm trong ảnh tổng thể',()=>{
    for(const [name,type] of [['Sổ đăng kiểm','dangkiem'],['GCN kiểm định (2 mặt)','dangkiem'],['Cà-vẹt xe','cavet'],['Đăng ký ô tô','cavet'],['Giấy chứng nhận bảo hiểm','gcnbaohiem'],['GCN TNDS','gcnbaohiem'],['GCNBH VCX','gcnbaohiem']]){
        assert.equal(viewer.paperType(name),type,name);
        assert.equal(viewer.category(name),'documents',name);
    }
    assert.equal(viewer.category('Tem đăng kiểm xe'),'overall');
});

test('mức zoom liên tục bị giới hạn từ vừa khung đến 4×',()=>{
    assert.equal(viewer.photoZoom(.4),1);
    assert.equal(viewer.photoZoom(2.75),2.75);
    assert.equal(viewer.photoZoom(9),4);
    assert.equal(viewer.photoZoom(NaN),1);
    assert.deepEqual(fit(600,1200,320,600,1,1.5),{w:240,h:480,canvasWidth:480,canvasHeight:600});
    assert.deepEqual(fit(600,1200,320,600,1,12),{w:640,h:1280,canvasWidth:1280,canvasHeight:640});
});
