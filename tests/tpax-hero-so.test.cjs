const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

test('b135: thẻ đầu màn hồ sơ TPAX có số hồ sơ, bấm để sao chép',()=>{
  const root=path.join(__dirname,'..');
  const js=fs.readFileSync(path.join(root,'tasco-tpax-claims.js'),'utf8');
  assert.ok(js.includes('class="tp-hero-so" data-so-copy="\'+esc(r.so_hs)+\'"'),'nút số hồ sơ trong thẻ Gara phụ trách');
  assert.ok(js.includes("const sc=e.target.closest('[data-so-copy]');if(sc)return soCopy(sc.dataset.soCopy);"),'bấm để sao chép');
  assert.ok(js.indexOf('data-so-copy')>js.indexOf('<small>Gara phụ trách</small>'));
  assert.ok(fs.readFileSync(path.join(root,'tasco-tpax-claims.css'),'utf8').includes('.tp-hero .tp-hero-so'));
});

test('b219: viên Số HS xuống hàng riêng, hiện đủ số hồ sơ',()=>{
  const css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  assert.match(css,/\.tp-hero \.rm-dv-ht>\.rb-hero-t\{display:contents\}/);
  assert.match(css,/\.tp-hero \.rm-dv-ht \.tp-hero-so\{grid-column:1\/-1;grid-row:3;/);
  assert.match(css,/\.tp-hero \.rm-dv-ht \.tp-hero-so b\{overflow:visible;text-overflow:clip;white-space:normal;/);
});
