/* b416: trang Tài khoản kết thúc gọn ở nhóm Đăng xuất: bỏ dòng "TASCO INSURANCE · Tài khoản nội bộ"
   và chỉ chừa đủ chỗ cho thanh điều hướng nổi (cao 60px, cách đáy max(12px, vùng an toàn - 8px)). */
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs');
const html=fs.readFileSync('mobile.html','utf8');
const acc=html.slice(html.indexOf('<section id="accountSection"'),html.indexOf('<section id="personalCloudSection"'));

test('không còn dòng TASCO INSURANCE · Tài khoản nội bộ trong trang Tài khoản',()=>{
  assert.ok(acc.includes('ws-settings-list--session'),'phải còn nhóm Đăng xuất');
  assert.ok(!acc.includes('Tài khoản nội bộ'));
  assert.ok(!acc.includes('ws-journey-note'));
  assert.ok(!html.includes('#accountSection .ws-journey-note'),'bỏ luật CSS không còn dùng');
});

test('Đăng xuất là khối cuối cùng của thân trang',()=>{
  const body=acc.slice(acc.indexOf('ws-settings-list--session'));
  assert.match(body,/handleLogout\(\)[\s\S]*?<\/button>\s*<\/div>\s*<\/div>\s*<\/section>\s*$/);
});

test('khoảng đệm đáy vừa đủ cho thanh điều hướng nổi, có tính vùng an toàn iPhone',()=>{
  const m=html.match(/\.tasco-workspace #mainApp\[data-shell\]\[data-page=account\]\{max-width:760px;padding:0 0 ([^!]+)!important\}/);
  assert.ok(m,'thiếu luật padding trang Tài khoản');
  assert.equal(m[1],'calc(max(12px,calc(env(safe-area-inset-bottom,0px) - 8px)) + 76px)');
  // Thanh nổi: cao 60px, cách đáy max(12px, vùng an toàn - 8px) → đệm = vị trí đỉnh thanh + 16px
  assert.ok(html.includes('height:60px;min-height:0;gap:0;padding:7px 6px;\n  bottom:max(12px,calc(env(safe-area-inset-bottom,0px) - 8px));'));
  const pad=s=>Math.max(12,s-8)+76,navTop=s=>Math.max(12,s-8)+60;
  for(const s of [0,20,34,48])assert.equal(pad(s)-navTop(s),16,'chừa 16px trên thanh khi vùng an toàn = '+s);
  assert.ok(pad(34)<118+34,'gọn hơn bản cũ');
});
