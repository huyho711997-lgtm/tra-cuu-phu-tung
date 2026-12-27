const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const S=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
test('b358: số dự phòng là nút mở bảng chỉnh',()=>{
  assert.match(S,/<button type="button" class="tp-hero-dp" data-hero-dp data-dp-edit/);
  assert.match(S,/closest\('\[data-dp-edit\]'\)\)return void dpSheet\(openSo\)/);
});
test('b358: đọc trước khi lưu, lỗi thì chỉ cho đọc lại, cần extension 152',()=>{
  const a=S.indexOf('function dpSheet('),b=S.indexOf('function stChipHtml(');const f=S.slice(a,b);
  assert.match(f,/tpRefreshRelay\(152\)/);
  assert.match(f,/dpJob\('dp_load'[\s\S]*dpJob\('dp_save',so,\{rows:sent\}\)/);
  assert.match(f,/go\.dataset\.go='load'/);
  assert.match(f,/dpBusy\.has\(so\)\)return;/);
});
