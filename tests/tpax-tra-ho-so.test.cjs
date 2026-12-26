'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { patch, nextVersion, install, PICK } = require('../tools/tpax-tra-ho-so/install.cjs');

const ALL = ['Thiếu ảnh tổn thất', 'Thừa/Thiếu hạng mục', 'Điều chỉnh phương án thay/sửa/KT sau', 'Điều chỉnh phương án giá', 'Sai thông tin, điều chỉnh lại'];
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
const text = (n) => String((n && (n.value || n.textContent)) || '').replace(/\s+/g, ' ').trim();

function popup(reasons, { names = ALL, checked = [], stuck = false, reject = true, open = true } = {}) {
  const log = { confirm: 0, close: 0 };
  const boxes = names.map((name, i) => {
    const b = { checked: checked.includes(i), labels: [{ textContent: ' ' + name + ' ' }], click() { if (!stuck) b.checked = !b.checked; } };
    return b;
  });
  const close = { textContent: 'Đóng', click: () => log.close++ };
  const go = { textContent: 'Từ chối', click: () => log.confirm++, closest: () => ({ querySelectorAll: () => [close, go] }) };
  const ctx = vm.createContext({ reject, arg: { reasons }, fold, text, shown: () => true, document: { getElementById: () => (open ? go : null), querySelectorAll: () => boxes } });
  const pick = vm.runInContext(PICK + '\npickReasons;', ctx);
  return { log, boxes, pick, ticked: () => boxes.flatMap((b, i) => (b.checked ? [names[i]] : [])) };
}

test('tick đúng lý do app gửi, bỏ tick thừa, bấm Từ chối đúng một lần', () => {
  const p = popup([ALL[3], ALL[0]], { checked: [1] });
  assert.equal(p.pick(), null);
  assert.equal(p.pick(), null);
  assert.deepEqual(p.ticked(), [ALL[0], ALL[3]]);
  assert.deepEqual(p.log, { confirm: 1, close: 0 });
});

test('không tự đoán lý do: thiếu, lạ hoặc không tick được thì đóng hộp, không từ chối', () => {
  for (const [p, want] of [
    [popup([]), /app chưa gửi lý do/],
    [popup(undefined), /app chưa gửi lý do/],
    [popup(['Lý do lạ']), /không khớp/],
    [popup([ALL[0], 'Lý do lạ']), /không khớp/],
    [popup([ALL[0]], { stuck: true }), /Không tick được/],
  ]) {
    assert.match(p.pick().error, want);
    assert.deepEqual(p.log, { confirm: 0, close: 1 });
  }
});

test('không đụng gì khi đang Duyệt hoặc hộp chưa mở', () => {
  for (const p of [popup([ALL[0]], { reject: false }), popup([ALL[0]], { open: false })]) {
    assert.equal(p.pick(), null);
    assert.deepEqual(p.log, { confirm: 0, close: 0 });
  }
});

const FIXTURE = `async function tpaxInTab() {
      let confirmed = false;
      const confirmDialog = () => {
        if (confirmed || !pick) return;
        for (const d of dialogs()) {
          if (!fold(text(d)).includes('chac chan muon duyet')) continue;
          const yes = d.querySelector(pick.css);
          if (yes && fold(text(yes)) === fold(pick.label)) { confirmed = true; yes.click(); return; }
        }
      };
      phase = 'click';
      btn.click();
        for (;;) {
          confirmDialog();
        }
}
async function job() {
      const r = await inTab(reject ? 'return' : 'approve', { text, snap, so_id: 1 });
}
`;

test('bản vá: chạy lại không vá hai lần, giữ CRLF, mã lạ thì không sửa', () => {
  const out = patch(FIXTURE);
  assert.match(out, /reasons, text, snap/);
  assert.match(out, /const stop = pickReasons\(\);/);
  assert.equal(patch(out), null);
  assert.match(patch(FIXTURE.replace(/\n/g, '\r\n')), /pickReasons\(\);\r\n/);
  assert.throws(() => patch('const a = 1;'), /Chưa sửa gì/);
});

test('cài đặt: sao lưu, chỉ đổi version trong manifest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ly-do-'));
  const dir = path.join(root, 'extension');
  fs.mkdirSync(dir);
  const manifest = '{\n  "manifest_version": 3,\n  "version": "1.35.136",\n  "content_scripts": []\n}\n';
  fs.writeFileSync(path.join(dir, 'manifest.json'), manifest);
  fs.writeFileSync(path.join(dir, 'review-jobs.js'), FIXTURE);
  assert.match(install(root), /1\.35\.136 -> 1\.35\.139/);
  assert.equal(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'), manifest.replace('1.35.136', '1.35.139'));
  assert.equal(fs.readdirSync(root).filter((n) => n.startsWith('_sao-luu-1.35.136')).length, 1);
  assert.match(install(dir), /không cần làm gì/);
  assert.equal(nextVersion('1.35.139'), '1.35.140');
  assert.equal(nextVersion('1.36.0'), '1.36.1');
  fs.rmSync(root, { recursive: true, force: true });
});

test('bấm xác nhận "Từ chối sẽ xóa toàn bộ lần trình" đúng một lần; bản đã vá lý do vẫn vá thêm được', () => {
  const out = patch(FIXTURE);
  const body = out.slice(out.indexOf('let confirmed'), out.lastIndexOf("      phase = 'click'", out.indexOf('btn.click()'))).split('      // TPAX hỏi')[0];
  const run = (reject, message, label = 'Phê duyệt') => {
    let clicks = 0;
    const yes = { textContent: label, click: () => clicks++ };
    const d = { textContent: message, querySelector: (css) => (css === '.swal2-confirm' ? yes : null) };
    const ctx = vm.createContext({ reject, pick: null, fold, text, shown: () => true, open0: new Set(), dialogs: () => [Object.assign(d, { matches: () => true })] });
    const confirmDialog = vm.runInContext(body + '\nconfirmDialog;', ctx);
    confirmDialog(); confirmDialog();
    return clicks;
  };
  const MSG = 'Thông báo Từ chối sẽ xóa toàn bộ lần trình (kể cả các level đã duyệt), hồ sơ trả về người trình. Bạn có chắc chắn không?';
  assert.equal(run(true, MSG), 1);
  assert.equal(run(true, 'Bạn có chắc chắn muốn xóa hồ sơ?'), 0);
  assert.equal(run(true, MSG, 'Xóa'), 0);
  assert.equal(run(false, MSG), 0);
});
