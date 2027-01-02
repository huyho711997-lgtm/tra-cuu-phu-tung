const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
globalThis.__tascoTetNoStart=true;
require(path.join(root,'tasco-tet.js'));
const {season,rowText,KEY}=globalThis.TascoTet;
const d=(y,m,day,h=12)=>new Date(y,m-1,day,h);

test('mùa Tết Đinh Mùi 2027: 28/01 → hết ngày 21/02, ngoài khoảng thì không chạy',()=>{
  assert.equal(season(d(2027,1,27,23)),null,'27/01 chưa tới mùa');
  const s=season(d(2027,1,28,0));
  assert.ok(s,'28/01 đã vào mùa');
  assert.equal(s.tet.getMonth(),1);assert.equal(s.tet.getDate(),6,'Mùng 1 là 06/02/2027');
  assert.ok(season(d(2027,2,21,23)),'cả ngày 21/02 vẫn trong mùa');
  assert.equal(season(d(2027,2,22,0)),null,'22/02 tự tắt');
  assert.equal(season(d(2027,1,2)),null,'hôm nay (02/01) chưa hiện');
});

test('năm sau tự bật lại theo ngày Tết của năm đó; năm chưa có lịch thì không chạy',()=>{
  const s=season(d(2028,1,20));assert.ok(s);assert.equal(s.tet.getDate(),26);
  assert.equal(season(d(2028,3,1)),null);
  assert.equal(season(d(2035,2,1)),null);
});

test('chữ phụ của dòng Hiệu ứng Tết trong Tài khoản',()=>{
  const s=season(d(2027,2,1));
  assert.equal(rowText(true,s),'Mai vàng ở Trang chủ, đến 21/02');
  assert.equal(rowText(false,s),'Đang tắt, Trang chủ như ngày thường');
  assert.equal(KEY,'tasco_tet_fx');
});

test('nạp đúng phiên bản trong mobile.html và service worker',()=>{
  const html=fs.readFileSync(path.join(root,'mobile.html'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const js=html.match(/tasco-tet\.js\?v=([\w-]+)/),css=html.match(/tasco-tet\.css\?v=([\w-]+)/);
  assert.ok(js&&css,'mobile.html có cả js và css');
  assert.ok(sw.includes('./tasco-tet.js?v='+js[1])&&sw.includes('./tasco-tet.css?v='+css[1]),'sw.js cache cùng phiên bản');
  assert.ok(html.indexOf('tasco-tet.js')>html.indexOf('tasco-home-highlights.js'),'nạp sau băng nổi bật của trang chủ');
});

test('hiệu ứng không che nội dung, không bắt chạm, tôn trọng Giảm chuyển động',()=>{
  const css=fs.readFileSync(path.join(root,'tasco-tet.css'),'utf8'),src=fs.readFileSync(path.join(root,'tasco-tet.js'),'utf8');
  assert.match(css,/#tetSky\{[^}]*pointer-events:none[^}]*z-index:0/);
  assert.match(css,/\.tet-branch\{[^}]*pointer-events:none/);
  assert.match(css,/prefers-reduced-motion:reduce\)\{\.tet-branch/);
  assert.match(src,/if\(!reduced\(\)&&!engine\)/,'giảm chuyển động thì không tạo canvas cánh rơi');
  assert.match(src,/document\.hidden|doc\.hidden/,'ẩn app thì gỡ hiệu ứng');
  assert.match(src,/if\(!doc\.documentElement\.classList\.contains\('tet-on'\)\)/,'chỉ đổi class khi khác, tránh vòng lặp với MutationObserver theo dõi class');
  assert.ok(!/gia-han-phien/.test(src));
});
