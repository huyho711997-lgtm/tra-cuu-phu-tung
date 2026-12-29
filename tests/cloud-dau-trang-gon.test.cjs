// b417: đầu trang "Cloud của tôi" gọn: dải dung lượng mảnh, số album gộp vào khu dung lượng, ô tìm một thanh kiểu hồ sơ TPAX có hiệu ứng tải lại
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../mobile.html'),'utf8');
const header=html.slice(html.indexOf('const mobileHeader=`'),html.indexOf('</header>`;',html.indexOf('const mobileHeader=`')));
test('khu dung lượng dùng dải mảnh thay vòng tròn, vẫn giữ các điểm JS cần',()=>{
  assert.ok(!header.includes('cv-ring'),'không còn vòng tròn');
  assert.match(header,/class="cv-bar" data-cloud-usage-track/);
  for(const k of ['data-cloud-used','data-cloud-cap','data-cloud-remaining','data-cloud-usage-percent','data-cloud-usage-note','data-action="storage-capacity"','data-cloud-album-count'])assert.ok(header.includes(k),k);
  assert.match(header,/Ảnh tự lưu lên Cloud/);
});
test('trang chính không còn dòng meta riêng; trang album vẫn dùng',()=>{
  assert.match(html,/if\(meta&&!album\)\{meta\.hidden=true;/);
  assert.match(html,/albumCount\.textContent=state\.albums\.length\+' album'/);
  assert.match(html,/Đã đồng bộ Cloud/);
});
test('ô tìm một thanh chứa ô nhập, nút lịch và nút tải lại; có vệt sáng và chip ngày',()=>{
  const i=html.indexOf('<div class="cloud-sbar" role="search">');assert.ok(i>0);
  const bar=html.slice(i,html.indexOf('</div>',i));
  for(const k of ['${searchField}','${dateField}','${syncButton}','${syncRing}'])assert.ok(bar.includes(k),k);
  assert.match(html,/const syncButton='<button class="cloud-sync" type="button" data-action="refresh"/);
  assert.match(html,/data-cloud-date-chip hidden/);
});
test('hiệu ứng tải lại: cl-syncing khi bận, cl-synced 2,2 giây khi xong không lỗi',()=>{
  const src=html.slice(html.indexOf('function paintSyncState(root){'),html.indexOf('function paintDateChip(root){'));
  const state={busy:true,error:''};let timer=null;
  const cls=new Set();const shell={classList:{contains:c=>cls.has(c),toggle:(c,on)=>on?cls.add(c):cls.delete(c),add:c=>cls.add(c),remove:(...c)=>c.forEach(x=>cls.delete(x))}};
  const root={querySelector:()=>shell};
  const fn=new Function('state','setTimeout','clearTimeout',src+';return paintSyncState;')(state,(f)=>{timer=f;return 1;},()=>{});
  fn(root);assert.ok(cls.has('cl-syncing'));
  state.busy=false;fn(root);assert.ok(!cls.has('cl-syncing'));assert.ok(cls.has('cl-synced'));timer();assert.ok(!cls.has('cl-synced'));
  state.busy=true;fn(root);state.busy=false;state.error='lỗi';fn(root);assert.ok(!cls.has('cl-synced'),'lỗi thì không báo xong');
});
test('CSS b417 có đủ hiệu ứng và tôn trọng giảm chuyển động',()=>{
  for(const k of ['@keyframes cl-comet','@keyframes cl-arrow-r','@keyframes cl-check','@keyframes cl-glide','.personal-cloud.cl-synced .cloud-ring .rf','.cv-pct-t:has(b:empty)'])assert.ok(html.includes(k),k);
  assert.match(html,/prefers-reduced-motion:reduce\)\{\.cloud-vault \.cv-bar>i/);
});
