const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const page = fs.readFileSync('mobile.html', 'utf8');
const script = page.split('<script id="tascoRemote">')[1].split('</script>')[0];
const env = vm.createContext({window:{},document:{addEventListener(){}}});
vm.runInContext(script.replace('return {paint,reset};','return {photoGeometry,photoKey,photoDirection,paperType,licenseCompareFields,mergeScannedItem};'),env);
const fit = (...args) => Object.fromEntries(Object.entries(env.window.TascoRemote.photoGeometry(...args)).map(([key,value]) => [key, Math.round(value)]));

test('ảnh giấy tờ xoay 90 độ vừa khung dọc hoặc ngang, không cắt góc',()=>{
    assert.deepEqual(fit(600,1200,320,600,0,false),{w:300,h:600,canvasWidth:320,canvasHeight:600});
    assert.deepEqual(fit(600,1200,320,600,1,false),{w:160,h:320,canvasWidth:320,canvasHeight:600});
    assert.deepEqual(fit(1200,600,700,230,1,false),{w:230,h:115,canvasWidth:700,canvasHeight:230});
    assert.deepEqual(fit(1200,600,700,230,3,false),fit(1200,600,700,230,1,false));
    assert.deepEqual(fit(1200,600,700,230,2,false),fit(1200,600,700,230,0,false));
});
test('phóng ảnh sau khi xoay vẫn cuộn được tới toàn bộ mép ảnh',()=>{
    assert.deepEqual(fit(600,1200,320,600,1,true),{w:320,h:640,canvasWidth:640,canvasHeight:600});
    assert.deepEqual(fit(1200,600,320,620,1,true),{w:1240,h:620,canvasWidth:620,canvasHeight:1240});
    assert.deepEqual(fit(600,1200,320,600,0,true),{w:600,h:1200,canvasWidth:600,canvasHeight:1200});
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
    assert.deepEqual(copy(viewer.licenseCompareFields(row)),[['Họ tên lái xe','Lái xe mẫu'],['Số GPLX','GPLX-MẪU'],['Hạng','C']]);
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
