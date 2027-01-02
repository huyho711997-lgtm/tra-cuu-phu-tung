const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('tab Soạn văn bản được nạp trong app và lưu sẵn cho service worker',()=>{
  const m=R('mobile.html'),sw=R('sw.js');
  for(const f of ['tasco-soan.js?v=496-o-ra-lenh','tasco-soan.css?v=496-o-ra-lenh']){assert.ok(m.includes(f),f);assert.ok(sw.includes(f),f);}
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

/* b495: giao diện Soạn văn bản đồng bộ kiểu app (anh duyệt ảnh demo 02/01/2027) */
test('b495: khung trắng, ô chọn, dòng thông tin bổ sung, thẻ lịch sử và tab cùng tên', async () => {
  const host = { innerHTML: '', querySelector: () => null };
  const sec = { hidden: false, style: {}, classList: { on: false, add() { this.on = true; }, remove() { this.on = false; }, contains() { return this.on; } },
    querySelector: (s) => (s === ':scope > .sv' ? host : null), appendChild() {}, scrollIntoView() {} };
  const handlers = {};
  const now = Date.now();
  const jobs = [
    { id: 'a', so_hs: 'TPAX/XCG-01/2027/0000109', bien_xe: '47A-123.45', mau_ten: 'Biên bản thỏa thuận bồi thường', status: 'done', created_at: new Date(now).toISOString() },
    { id: 'b', so_hs: '', bien_xe: '', mau_ten: 'Biên bản tai nạn', status: 'error', created_at: new Date(now).toISOString() }];
  const q = { select: () => q, order: () => q, limit: () => q, then: (a, b) => Promise.resolve({ data: jobs }).then(a, b) };
  const saved = { window: global.window, document: global.document };
  global.window = global;
  global.document = { getElementById: (id) => (id === 'askSection' ? sec : null), addEventListener: (t, f) => { handlers[t] = f; }, querySelector: () => null, hidden: false };
  global.addEventListener = () => {};
  global.TascoFeatures = { isAdmin: () => true };
  delete require.cache[require.resolve('../tasco-soan.js')];
  require('../tasco-soan.js');
  global.TascoSoan.configure({ client: () => ({ from: () => q }) });
  await global.TascoSoan.open();
  const h = host.innerHTML;
  for (const k of ['class="sv-panel"><div class="sv-tabs"', 'class="sv-sel is-empty" data-sv="claim"', 'Hồ sơ TPAX', '<span>Gợi ý</span>', 'class="sv-extra is-warn" data-sv="extra"', 'Còn thiếu 3 mục cho mẫu này',
    'class="ak-comp-wrap sv-comp-wrap"><div class="ak-comp sv-comp">', 'class="ak-tool is-plus" data-sv="extra"', 'class="ak-tool is-model sv-tpl" data-sv="tpl"', '<span>Thỏa thuận bồi thường</span>'])
    assert.ok(h.includes(k), k);
  assert.ok(!h.includes('+ Bổ sung thông tin') && !h.includes('sv-warn') && !h.includes('sv-cta'), 'bỏ chip trùng, khung vàng và nút to cũ');
  assert.match(h, /class="ak-send" data-sv="send" aria-label="Soạn văn bản" disabled>/, 'chưa có lệnh thì nút gửi mờ');
  assert.ok(!/data-ak[=\s>]|data-ak-input/.test(h), 'không dùng thuộc tính của ô chat để khỏi lẫn sự kiện');
  assert.match(h, /data-sv="tab" data-v="chat">Trò chuyện AI</);
  assert.match(h, /class="sv-bar"><b>Bản đã soạn<\/b><span>2 bản/);
  assert.equal((h.match(/class="sv-job"/g) || []).length, 2);
  assert.match(h, /<span class="sv-st is-ok">Số liệu khớp<\/span>/);
  assert.match(h, /<span class="sv-st is-bad">Chưa soạn được<\/span>/);
  assert.ok(h.includes('47A-123.45 · TPAX/XCG-01/2027/0000109') && h.includes('Không gắn hồ sơ'));
  Object.assign(global, saved);
});
test('b495: bảng chọn dùng kiểu bảng Hoàn ứng, CSS đầu trang gọn và giao diện tối', () => {
  const js = R('tasco-soan.js'), css = R('tasco-soan.css');
  assert.match(js, /className = 'rb-ov hu sv-sheet '/);
  for (const k of ['rb-sheet hu-sheet', 'hu-grab', 'hu-sh-t', 'hu-icbtn', 'hu-card sv-hc', 'class="hu-row sv-pk"', 'class="sv-sbar"', 'class="hu-fields"', 'form="svExtra" class="hu-cta"'])
    assert.ok(js.includes(k), k);
  assert.ok(!/dr-sheet|sv-list|sv-none|sv-badge/.test(js), 'bỏ hẳn bảng và nhãn kiểu cũ');
  assert.match(css, /#askSection \.ws-journey-top>button\{[^}]*width:35px;height:35px;[^}]*border-radius:12px/);
  assert.match(css, /#askSection \.ws-journey-top>button \.ws-icon\{width:17px;height:17px\}/);
  assert.match(css, /\.sv-panel\{[^}]*border-radius:20px/);
  assert.match(css, /\.sv-chips\{[^}]*overflow-x:auto/);
  assert.match(css, /html\.dark #askSection \.ak-ctl \.ak-ico\{color:var\(--ws-text\)\}/);
  assert.ok(!css.includes('.sv-warn') && !css.includes('.sv-cta'), 'bỏ khung vàng, nút to cũ');
  assert.match(css, /#askSection \.sv \.sv-tabs\{[^}]*border-radius:999px/);
  assert.match(css, /#askSection \.ak-ctl\{[^}]*border-radius:20px;background:var\(--ws-surface\)/);
});
