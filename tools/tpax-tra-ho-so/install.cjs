'use strict';
// Vá review-jobs.js của extension để trả hồ sơ qua được hộp "Lý do từ chối" mới của TPAX.
// Chỉ sửa review-jobs.js và số version trong manifest.json. Chạy lại nhiều lần không sao.
//   node tools/tpax-tra-ho-so/install.cjs "<thư mục extension>"
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const MARK = 'btnXacNhanLyDoTuChoi';
const MARK_CONFIRM = 'tu choi se xoa toan bo lan trinh';
const MIN_VERSION = [1, 35, 139];

// Chạy trong tpaxInTab (trang TPAX): dùng sẵn shown, text, fold, arg, reject của hàm đó.
const PICK = `      // TPAX hỏi "Lý do từ chối" (ô tick) sau khi bấm Từ chối: tick đúng lý do người duyệt đã chọn trên app rồi bấm Từ chối trong hộp đó.
      // Không tự đoán lý do: app chưa gửi hoặc không khớp thì đóng hộp và báo lại.
      let picked = false; let waited = 0;
      const pickReasons = () => {
        if (!reject || picked) return null;
        const go = document.getElementById('btnXacNhanLyDoTuChoi');
        if (!go || !shown(go)) return null;
        const boxes = [...document.querySelectorAll('input[type="checkbox"][id^="ly_do_tu_choi_"]')];
        if (!boxes.length && ++waited < 3) return null; // danh sách lý do có thể nạp chậm
        const names = boxes.map((b) => text((b.labels && b.labels[0]) || b.closest('label') || b.parentElement));
        const have = names.map(fold);
        const want = (arg.reasons || []).map(fold);
        const cancel = (error) => {
          const host = go.closest('.modal, .esmodal, .swal2-popup, [role="dialog"]');
          const x = host && [...host.querySelectorAll('button, a.btn')].find((n) => shown(n) && fold(text(n)) === 'dong');
          if (x) x.click();
          return { error };
        };
        if (!want.length || !want.every((w) => have.includes(w))) {
          return cancel('TPAX yêu cầu chọn "Lý do từ chối"' + (names.length ? ' (' + names.join('; ') + ')' : '') + (want.length ? ' nhưng lý do app gửi không khớp' : ' nhưng app chưa gửi lý do') + ', chưa từ chối. Hãy tải lại app, chọn lý do rồi trả lại.');
        }
        const off = (b, i) => b.checked !== want.includes(have[i]);
        boxes.forEach((b, i) => { if (off(b, i)) b.click(); });
        if (boxes.some(off)) return cancel('Không tick được lý do từ chối trên TPAX, chưa từ chối.');
        if (go.disabled) return null;
        picked = true; go.click();
        return null;
      };
`;

const PATCHES = [
  ["      phase = 'click';\n      btn.click();\n", (a) => PICK + a],
  ["          confirmDialog();\n", (a) => a + '          const stop = pickReasons();\n          if (stop) return stop;\n'],
  ["      const r = await inTab(reject ? 'return' : 'approve', { text, snap,", () =>
    "      const reasons = reject && Array.isArray(c.ly_do_ds) ? c.ly_do_ds.map((x) => String(x).trim()).filter(Boolean).slice(0, 10) : [];\n" +
    "      const r = await inTab(reject ? 'return' : 'approve', { reasons, text, snap,"],
];

// Hộp "Từ chối sẽ xóa toàn bộ lần trình… Bạn có chắc chắn không?" (nút xác nhận tên "Phê duyệt"): người duyệt đã xác nhận trên app.
const CONFIRM_PATCHES = [
  ["        if (confirmed || !pick) return;\n", () => "        if (confirmed || (!reject && !pick)) return;\n"
    + "        const want = reject ? { css: '.swal2-confirm', label: 'Phê duyệt' } : pick;\n"],
  ["          if (!fold(text(d)).includes('chac chan muon duyet')) continue;\n          const yes = d.querySelector(pick.css);\n", () =>
    "          if (!fold(text(d)).includes(reject ? 'tu choi se xoa toan bo lan trinh' : 'chac chan muon duyet')) continue;\n          const yes = d.querySelector(want.css);\n"],
  ["fold(text(yes)) === fold(pick.label)", () => "fold(text(yes)) === fold(want.label)"],
];

function patch(source) {
  const todo = [...(source.includes(MARK) ? [] : PATCHES), ...(source.includes(MARK_CONFIRM) ? [] : CONFIRM_PATCHES)];
  if (!todo.length) return null;
  const crlf = source.includes('\r\n');
  let out = source.replace(/\r\n/g, '\n');
  for (const [anchor, make] of todo) {
    const found = out.split(anchor).length - 1;
    if (found !== 1) throw new Error('review-jobs.js khác bản dự kiến (điểm neo "' + anchor.trim().slice(0, 50) + '" thấy ' + found + ' lần). Chưa sửa gì.');
    out = out.replace(anchor, () => make(anchor));
  }
  new vm.Script(out, { filename: 'review-jobs.js' }); // lỗi cú pháp thì dừng trước khi ghi
  return crlf ? out.replace(/\n/g, '\r\n') : out;
}

function nextVersion(current) {
  const n = current.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((n[i] || 0) < MIN_VERSION[i]) return MIN_VERSION.join('.');
    if ((n[i] || 0) > MIN_VERSION[i]) break;
  }
  n[n.length - 1] += 1;
  return n.join('.');
}

function install(target) {
  if (!target) throw new Error('Thiếu đường dẫn thư mục extension.');
  const dir = [target, path.join(target, 'extension')].map((d) => path.resolve(d))
    .find((d) => fs.existsSync(path.join(d, 'manifest.json')) && fs.existsSync(path.join(d, 'review-jobs.js')));
  if (!dir) throw new Error('Không thấy manifest.json và review-jobs.js trong ' + target);
  const jobsPath = path.join(dir, 'review-jobs.js');
  const manifestPath = path.join(dir, 'manifest.json');
  const patched = patch(fs.readFileSync(jobsPath, 'utf8'));
  if (patched === null) return 'Extension đã có bản vá, không cần làm gì.';
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  const found = manifest.match(/"version"\s*:\s*"([\d.]+)"/);
  if (!found) throw new Error('manifest.json không có số version. Chưa sửa gì.');
  const version = nextVersion(found[1]);
  const backup = path.join(dir, '..', '_sao-luu-' + found[1] + '-ly-do-' + Date.now());
  fs.mkdirSync(backup);
  for (const file of [jobsPath, manifestPath]) fs.copyFileSync(file, path.join(backup, path.basename(file)));
  fs.writeFileSync(jobsPath, patched);
  // Ghi manifest SAU CÙNG: tu-nap-lai.js thấy version mới sẽ tự nạp lại
  fs.writeFileSync(manifestPath, manifest.replace(found[0], () => found[0].replace(found[1], version)));
  return 'Đã vá ' + found[1] + ' -> ' + version + '. Sao lưu: ' + backup;
}

module.exports = { patch, nextVersion, install, PICK };
if (require.main === module) {
  try { console.log(install(process.argv[2])); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
