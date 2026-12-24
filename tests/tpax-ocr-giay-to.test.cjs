// b216: nút "Đọc giấy tờ" ở khối GPLX và Đăng kiểm
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const cut=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const line=rx=>{const m=src.match(rx);assert.ok(m,String(rx));return m[0];};
const an=src.slice(src.lastIndexOf('\n',src.indexOf('const anPlate=v=>'))+1,src.indexOf('  function anMerge('));
const ctx=vm.createContext({console,svg:x=>x,I:{},esc:String,root:{tascoAiAllowed:()=>ctx.admin,TascoAsk:{readDocument(){}}},admin:true});
vm.runInContext([line(/  const nrm=.*\n/),line(/  const AN_LBL=.*\n/),line(/  const GPLX=.*\n/),cut('  const gplxList=','  const gplxText='),an,cut('  const OCR={','  /* Điền vào form'),'this.merge=ocrMerge;this.btn=ocrBtn;'].join('\n'),ctx);
const j=x=>JSON.parse(JSON.stringify(x));
test('GPLX: gộp nhiều ảnh, hạng chỉ lấy theo danh mục TPAX',()=>{
  const m=j(ctx.merge('gplx',[{type:'license',fields:{gplxSo:'660123456789',gplxHang:'HẠNG C',laiXe:'NGUYỄN VĂN A'}},{type:'license',fields:{gplxHang:'C',gplxTu:'01/02/2023',gplxDen:'01/02/2028'}}],{driver:'Nguyễn Văn A'}));
  assert.deepEqual(m,{fields:{gplx_so:'660123456789',gplx_hang:'C',gplx_hieu_luc:'01/02/2023',gplx_het_han:'01/02/2028'},warn:[]});
  assert.equal(ctx.merge('gplx',[{fields:{gplxSo:'660123456789',gplxHang:'ZZ'}}]).fields.gplx_hang,undefined);
});
test('GPLX: khác tên lái xe thì cảnh báo; giấy đăng kiểm không điền nhầm vào GPLX',()=>{
  assert.match(ctx.merge('gplx',[{fields:{gplxSo:'660123456789',laiXe:'TRẦN B'}}],{driver:'Nguyễn A'}).warn[0],/khác lái xe/);
  assert.deepEqual(j(ctx.merge('gplx',[{type:'inspection',fields:{dkSo:'KE1234567'}}]).fields),{});
});
test('Đăng kiểm: bỏ ảnh của xe khác, bỏ ngày hết hạn vô lý, báo khi hai ảnh đọc khác nhau',()=>{
  const p={plate:'50H71348'};
  const a=ctx.merge('dk',[{fields:{dkSo:'KE1234567',bienSo:'47A-12345'}}],p);assert.deepEqual(j(a.fields),{});assert.match(a.warn[0],/khác xe/);
  const b=ctx.merge('dk',[{fields:{dkSo:'KE1234567',dkTu:'10/01/2026',dkDen:'10/01/2025',bienSo:'50H-713.48'}}],p);assert.equal(b.fields.dangkiem_hieu_luc,'10/01/2026');assert.equal(b.fields.dangkiem_het_han,undefined);
  const c=ctx.merge('dk',[{fields:{dkDen:'10/01/2027'}},{fields:{dkDen:'10/07/2027'}}],p);assert.equal(c.fields.dangkiem_het_han,'10/01/2027');assert.match(c.warn[0],/đọc khác nhau/);
});
test('nút chỉ ở hai khối và chỉ khi được dùng AI; không tự lưu',()=>{
  assert.match(ctx.btn('Giấy phép lái xe'),/data-ocr="gplx"/);assert.match(ctx.btn('Đăng kiểm'),/data-ocr="dk"/);assert.equal(ctx.btn('Thông tin lái xe'),'');
  ctx.admin=false;assert.equal(ctx.btn('Đăng kiểm'),'');ctx.admin=true;
  const c=cut('  const OCR={','  /* b212: lùi');assert.doesNotMatch(c,/edSave\(/);assert.match(c,/capture="environment" data-ocr-cam/);assert.match(src,/\['data-ocr-lib',4\]/);
});
