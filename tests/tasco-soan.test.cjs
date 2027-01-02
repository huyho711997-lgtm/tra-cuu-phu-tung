const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('tab Soạn văn bản được nạp trong app và lưu sẵn cho service worker',()=>{
  const m=R('mobile.html'),sw=R('sw.js');
  for(const f of ['tasco-soan.js?v=494-soan','tasco-soan.css?v=494-soan']){assert.ok(m.includes(f),f);assert.ok(sw.includes(f),f);}
  assert.ok(m.includes('TascoSoan?.configure'));
  assert.ok(m.includes('window.TascoDocLibs='));
  for(const t of ['BM.Thoa-thuan-boi-thuong.docx','BM.Tasco.XCG.01.03.docx','BM.Tasco.XCG.01.05.docx'])assert.ok(fs.existsSync(path.join(__dirname,'..','assets',t)),t);
});
test('danh sách việc không kéo tệp base64 về',()=>{
  const list=R('tasco-soan.js').match(/const LIST = '([^']+)'/)[1];
  assert.doesNotMatch(list,/b64|du_lieu|ket_qua/);
});
test('bảng việc chỉ quản trị viên dùng được',()=>{
  const sql=R('supabase/migrations/20270102213000_ai_soan_jobs.sql');
  assert.match(sql,/enable row level security/);
  assert.equal((sql.match(/create policy/g)||[]).length,4);
  assert.equal((sql.match(/is_admin\(\)/g)||[]).length,5);
});
