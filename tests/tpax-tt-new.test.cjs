const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const objs=new Function('rec','const '+'rpObject=()=>({so_id_doi_tuong:"9",lh_nv:"VCX_MAIN"});'+cut('  function ttObjects(','  function ttNew(')+';return ttObjects(rec);');
test('b204: đối tượng lấy theo bảng tổn thất, gộp trùng, thân vỏ đứng trước',()=>{
  const r=objs({ton_that:[{so_id_doi_tuong:8,lh_nv:'TNDS',ten_doi_tuong:'Xe <b>B</b>'},{so_id_doi_tuong:7,lh_nv:'VCX_MAIN',ten_doi_tuong:'Xe A'},{so_id_doi_tuong:7,lh_nv:'VCX_MAIN',ten_doi_tuong:'Xe A'}]});
  assert.deepEqual(r.map(x=>[x.dt,x.lh,x.ten]),[['7','VCX_MAIN','Xe A'],['8','TNDS','Xe B']]);
});
test('b204: hồ sơ chưa có hạng mục thì lấy xe của hồ sơ',()=>assert.deepEqual(objs({ton_that:[]}).map(x=>x.dt),['9']));
test('b204: lô đầu tạo hạng mục, lô sau bổ sung; bắt buộc đủ thông tin',()=>{
  const f=cut('  function ttNew(','  /* Hộp tải ảnh lên TPAX dùng chung');
  assert.match(f,/create:!sent,\.\.\.\(sent\?\{append:true\}:\{\}\)/);
  assert.match(f,/&&pick&&md&&pa&&pics\.length&&!busy/);
  assert.match(cut('  async function tpUploadBox(','bg.remove();stop();'),/o\.ready\?f:/);
  assert.match(s,/changes:o\.changes\(paths,sent\)/);
});
