'use strict';
// Màn "Chưa kết nối được" (native/offline.html, nằm trong IPA): giữ nguyên các nút/luồng, sáng tối theo app.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const page = fs.readFileSync(path.join(__dirname, '..', 'native', 'offline.html'), 'utf8');
const mobile = fs.readFileSync(path.join(__dirname, '..', 'mobile.html'), 'utf8');

test('giữ đủ các nút và vùng trạng thái mà script dùng', () => {
  for (const id of ['startCam', 'retry', 'openApp', 'netBanner', 'queueNote', 'cam', 'shutter', 'sheet', 'toast']) {
    assert.ok(page.includes(`id="${id}"`), 'thiếu #' + id);
  }
  assert.match(page, /\$\('startCam'\)\.onclick = openCam/);
  assert.match(page, /\$\('retry'\)\.onclick = function \(\) \{ location\.replace\(APP_URL\); \}/);
  assert.match(page, /\$\('openApp'\)\.onclick = function \(\) \{ location\.replace\(APP_URL\); \}/);
});

test('thẻ "Đã có mạng trở lại" ẩn sẵn, chỉ hiện khi có mạng', () => {
  assert.match(page, /<div id="netBanner"[^>]*\bhidden\b/);
  assert.match(page, /function net\(\) \{[^}]*\$\('netBanner'\)\.hidden = !on;[^}]*classList\.toggle\('online', on\)/);
});

test('sáng/tối: mặc định theo app, app ghi theme vào offline-meta.json', () => {
  assert.match(page, /localStorage\.getItem\('theme'\)/);
  assert.match(page, /prefers-color-scheme: dark/);
  assert.match(page, /:root\[data-theme=dark\]\{/);
  assert.match(page, /meta\.theme = data\.theme === 'dark' \|\| data\.theme === 'light'/);
  assert.match(page, /readMeta\(\)\.then\(function \(\) \{ applyTheme\(\);/);
  assert.match(mobile, /theme: document\.documentElement\.classList\.contains\('dark'\) \? 'dark' : 'light', at: Date\.now\(\) \}/);
});

test('không dùng color-mix (iOS cũ không hiểu, trang offline không tải lại được)', () => {
  assert.ok(!/color-mix\(/.test(page));
});
