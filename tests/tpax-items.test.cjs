const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const T=require('../tasco-tpax-items.js');

test('danh mục tên hạng mục TPAX: bỏ trùng, bỏ nhân công/vật tư, tên hay dùng lên trước (b113)',()=>{
  assert.ok(T.size>=200);
  assert.deepEqual(T.top(3),['Cản trước','Tai xe trái','Cửa sau phải']);
  assert.equal(T.search('trươc',{limit:50}).filter(x=>T.fold(x.t)==='can truoc').length,1,'"Cản trươc" gõ sai đã gộp vào "Cản trước"');
  for(const bad of ['Công thay thế phụ tùng','Keo dán kính','Gas lạnh','Tháo lắp kính chắn gió','Nước làm mát'])assert.equal(T.canon(bad),null,bad);
  assert.equal(T.canon('THƯỚC LÁI'),'Thước lái','chữ in hoa trên TPAX được viết lại cho dễ đọc');
});

test('tìm không dấu, đồng nghĩa và cách gọi quen đổi về đúng tên TPAX',()=>{
  assert.equal(T.search('can tr')[0].t,'Cản trước');
  assert.equal(T.search('mâm')[0].t,'Lazang trước phải');
  assert.equal(T.search('vè')[0].t,'Tai xe trái');
  assert.equal(T.search('nap capo')[0].t,'Capo');
  assert.equal(T.canon('nắp ca pô'),'Capo');
  assert.equal(T.canon('Mặt ca lăng'),'Ca lăng');
  assert.equal(T.canon('cản trước'),'Cản trước');
  assert.equal(T.canon('Bộ phận lạ'),null,'tên ngoài danh mục vẫn giữ như người dùng gõ');
  assert.deepEqual(T.search('cửa trước',{exclude:['Cửa trước phải']}).map(x=>x.t).includes('Cửa trước phải'),false);
});

test('nhóm theo bộ phận',()=>{
  assert.equal(T.group('Cản trước'),'Đầu xe');
  assert.equal(T.group('Ốp đen cản trước'),'Đầu xe','"đen" (màu) không bị nhầm với "đèn"');
  assert.equal(T.group('Cốp sau'),'Đuôi xe');
  assert.equal(T.group('Cửa sau phải'),'Thân bên');
  assert.equal(T.group('Đèn pha phải'),'Kính, gương, đèn');
  assert.equal(T.group('Chắn bùn gầm máy'),'Gầm, máy, bánh xe');
});

test('bổ sung tên mới từ dữ liệu TPAX đồng bộ, mức độ tổn thất theo TPAX',()=>{
  const n=T.size;
  assert.equal(T.merge([[{ten:'Cản trước'},{ten:'Ốp <b>gầm</b> mới'},{ten:'Công sơn'}],null]),1);
  assert.equal(T.size,n+1);assert.equal(T.canon('op gam moi'),'Ốp gầm mới');
  assert.deepEqual(T.MUC_DO.slice(0,6),['Xước','Móp','Cong vênh','Vỡ','Rách/thủng','Gãy']);
  assert.equal(T.toggleMucDo('Xước','Móp'),'Xước, Móp');
  assert.equal(T.toggleMucDo('Xước, Móp','móp'),'Xước');
  assert.equal(T.hasMucDo('Xước, Móp','Móp'),true);
});

test('Giám định từ xa dùng danh mục TPAX: bộ mẫu, ô thêm hạng mục, sửa hạng mục, mô tả hư hỏng',()=>{
  const html=fs.readFileSync('mobile.html','utf8');
  const a=html.indexOf('<script id="tascoRemote">'),rm=html.slice(a,html.indexOf('</script>',a));
  const tpl=/dau:\[([^\]]+)\],duoi:\[([^\]]+)\],than:\[([^\]]+)\]/.exec(rm);assert.ok(tpl);
  for(const n of [].concat(...tpl.slice(1).map(x=>x.split(',').map(y=>y.replace(/'/g,'').trim()))))assert.equal(T.canon(n),n,'mẫu dùng đúng tên TPAX: '+n);
  assert.ok(rm.includes("const nn=tpxName(nm.charAt(0)"),'thêm hạng mục: đổi về tên TPAX');
  assert.ok(rm.includes("const ten=fmCl(tpxName(box.querySelector('[data-hm=tenHangMuc]').value),200);"),'sửa hạng mục: đổi về tên TPAX');
  assert.ok(rm.includes("'+mdPick(it)+'")&&rm.includes('data-hm="mucDoMa"'),'b122: mô tả hư hỏng chọn từ danh mục mức độ TPAX (danh sách thả xuống), lưu cả mã');
  assert.ok(rm.includes("matches('[data-rm-add],[data-rm-it],[data-hm=\"tenHangMuc\"]'))tpsShow"),'gợi ý khi gõ');
  assert.ok(html.includes('<script src="tasco-tpax-items.js?v=3-master"></script>'));
  assert.ok(html.includes("if(window.TascoTpaxItems)window.TascoTpaxItems.client=()=>supabase;"));
  assert.match(fs.readFileSync('sw.js','utf8'),/'\.\/tasco-tpax-items\.js\?v=3-master'/);
});
