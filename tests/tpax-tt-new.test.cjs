const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const objs=new Function('rec','const '+'rpObject=()=>({so_id_doi_tuong:"9",lh_nv:"VCX_MAIN"});'+cut('  function ttObjects(','  async function ttNew(')+';return ttObjects(rec);');
test('b204: đối tượng lấy theo bảng tổn thất, gộp trùng, thân vỏ đứng trước',()=>{
  const r=objs({ton_that:[{so_id_doi_tuong:8,lh_nv:'TNDS',ten_doi_tuong:'Xe <b>B</b>'},{so_id_doi_tuong:7,lh_nv:'VCX_MAIN',ten_doi_tuong:'Xe A'},{so_id_doi_tuong:7,lh_nv:'VCX_MAIN',ten_doi_tuong:'Xe A'}]});
  assert.deepEqual(r.map(x=>[x.dt,x.lh,x.ten]),[['7','VCX_MAIN','Xe A'],['8','TNDS','Xe B']]);
});
test('b204: hồ sơ chưa có hạng mục thì lấy xe của hồ sơ',()=>assert.deepEqual(objs({ton_that:[]}).map(x=>x.dt),['9']));
test('b204: lô đầu tạo hạng mục, lô sau bổ sung; bắt buộc đủ thông tin',()=>{
  const f=cut('  async function ttNew(','  /* Hộp tải ảnh lên TPAX dùng chung');
  assert.match(f,/create:!sent,\.\.\.\(sent\?\{append:true\}:\{\}\)/);
  assert.match(f,/&&pick&&md&&pa&&pics\.length&&!busy/);
  assert.match(cut('  function pqPrep(','  /* o: {label'),/ready\?f:await tpShrink\(f\)/);
});
test('b427: mức độ tổn thất ở Thêm hạng mục là danh sách thả xuống kiểu Bên tham gia, hay dùng lên đầu',()=>{
  const g=new Function(cut('  const TT_MD_HOT=','  async function ttNew(')+';return ttMdGroups;')();
  const cat=[['TPAX/MĐTT/12','Ô xy hóa'],['TPAX/MĐTT/05','Móp'],['TPAX/MĐTT/04','Xước'],['TPAX/MĐTT/21','Mất cắp/mất cướp Toàn bộ']];
  const r=g(cat);
  assert.deepEqual(r.hot.map(x=>x[1]),['Xước','Móp']);
  assert.deepEqual(r.rest.map(x=>x[1]),['Ô xy hóa','Mất cắp/mất cướp Toàn bộ']);
  assert.deepEqual(g(null),{hot:[],rest:[]});
  const f=cut('  async function ttNew(','  /* Hộp tải ảnh lên TPAX dùng chung');
  assert.doesNotMatch(f,/tp-tte-chips/);
  assert.match(f,/class="sc-dd tp-ttn-md"><button type="button" class="sc-dd-btn/);
  assert.match(f,/class="sc-dd-opt'\+\(md===c\?' on':''\)/);
  assert.match(f,/role="listbox"/);
  assert.match(f,/md=m\.dataset\.nmdv;mdOpen=false/);
  assert.match(f,/!md&&'mức độ'/);
  assert.match(f,/muc_do:m0/);
});
test('b427: kiểu .sc-dd của Bên tham gia giám định dùng chung cho Thêm hạng mục',()=>{
  const c=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-bentg.css'),'utf8');
  for(const k of ['sc-dd','sc-dd-btn','sc-dd-menu','sc-dd-opt','sc-dd-opt.on'])assert.match(c,new RegExp('\\.tp-bt \\.'+k.replace('.','\\.')+'[^{]*\\.tp-ttn \\.'+k.replace('.','\\.')));
});
test('b427: ô tìm trong danh sách mức độ lọc không phân biệt dấu, chỉ vẽ lại danh sách khi gõ',()=>{
  const f=cut('  async function ttNew(','  /* Hộp tải ảnh lên TPAX dùng chung');
  const fold=new Function('return '+/const mdFold=(t=>[^\n]*?);\n/.exec(f)[1])();
  assert.equal(fold('Mất cắp/mất cướp  Bộ phận'),'mat cap/mat cuop bo phan');
  assert.equal(fold('ĐỐT'),'dot');
  assert.match(f,/data-nmdq/);
  assert.match(f,/mdQ=t\.value;if\(!e\.isComposing\)mdRefilter\(\)/);
  assert.match(f,/Không có mức độ nào khớp/);
});
