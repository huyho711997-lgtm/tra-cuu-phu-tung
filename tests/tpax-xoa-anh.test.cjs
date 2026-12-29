// b425: nút Xoá ảnh trong trình xem ảnh hồ sơ TPAX.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const R = __dirname + '/../', js = fs.readFileSync(R + 'tasco-tpax-claims.js', 'utf8'), html = fs.readFileSync(R + 'mobile.html', 'utf8');
test('xoá ảnh: hỏi xác nhận trước khi gửi lệnh, chỉ ở màn xem ảnh thường, không cho xoá trang PDF', () => {
  const f = js.slice(js.indexOf('async function phRemove('), js.indexOf('function phOpen('));
  assert.ok(f.indexOf('await askDel(') > 0 && f.indexOf('await askDel(') < f.indexOf("dgJob('photo_del'"));
  assert.match(js, /remove:plain\?id=>phRemove\(so,id\):null/); assert.match(js, /i\.noDelete=1/); assert.match(html, /del\.hidden=!!row\.noDelete/);
  assert.match(fs.readFileSync(R + 'supabase/migrations/20261229060000_tpax_jobs_kind_photo_del.sql', 'utf8'), /'mail_inbox','photo_del'/);
});
