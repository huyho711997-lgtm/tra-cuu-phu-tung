/* Tự nạp lại extension khi file trên máy trung gian được cập nhật: không cần đến bấm "Tải lại" / F5.
   Thấy manifest.json trên đĩa có phiên bản mới hơn hai lượt liền (mỗi phút một lượt), đủ file và không có lệnh đang chạy
   thì chrome.runtime.reload(), sau đó F5 các tab claim.tpax.vn. Không đụng gia-han-phien.js. */
(function (root) {
  'use strict';
  const ALARM = 'tpax-tu-nap-lai', KEY = 'tpaxTuNapLai';
  const num = (v) => String(v).split('.').map((n) => parseInt(n, 10) || 0);
  const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; } return false; };
  const load = async () => (await chrome.storage.local.get(KEY))[KEY] || {};
  const save = (v) => chrome.storage.local.set({ [KEY]: v });
  const read = async (path) => { const r = await fetch(chrome.runtime.getURL(path), { cache: 'no-store' }); if (!r.ok) throw Error(path); return r; };
  // Phiên bản mới trên đĩa, chỉ khi manifest đọc được và mọi file khai báo đều có mặt (tránh nạp bản chép dở).
  async function diskVersion() {
    const cur = chrome.runtime.getManifest();
    const m = await (await read('manifest.json')).json();
    if (m.name !== cur.name || m.manifest_version !== cur.manifest_version || !newer(m.version, cur.version)) return '';
    const files = [m.background?.service_worker, m.action?.default_popup, ...(m.content_scripts || []).flatMap((c) => [...(c.js || []), ...(c.css || [])])].filter(Boolean);
    for (const f of files) await read(f);
    return m.version;
  }
  async function check() {
    const v = await diskVersion().catch(() => ''), st = await load();
    if (!v || st.tried === v) return 'skip'; // tried: đã nạp một lần mà không nhận bản này thì không lặp
    if (st.seen !== v) { await save({ ...st, seen: v }); return 'seen'; }
    // 1.35.136: làn hỏi lệnh mới chạy cùng nhịp báo thức nên lúc kiểm tra hay đang bận; chờ tối đa 25 giây cho rảnh.
    for (let i = 0; i < 25 && root.tpaxJobsBusy?.(); i++) { await new Promise((r) => setTimeout(r, 1000)); await load(); } // gọi API để worker không ngủ
    if (root.tpaxJobsBusy?.()) return 'busy';
    await save({ tried: v, reloadTabs: true });
    chrome.runtime.reload();
    return 'reload';
  }
  // Sau khi nạp lại: F5 tab TPAX để nhận mã mới; bỏ qua tab đang gõ dở.
  const typing = () => { const e = document.activeElement; return document.hasFocus() && !!e && /^(INPUT|TEXTAREA)$/.test(e.tagName) && !!e.value; };
  async function reloadTabs() {
    const st = await load();
    if (!st.reloadTabs) return 0;
    await save({ ...st, reloadTabs: false });
    let n = 0;
    for (const t of await chrome.tabs.query({ url: 'https://claim.tpax.vn/*' })) {
      try {
        const r = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: typing }).catch(() => null);
        if (r?.[0]?.result) continue;
        await chrome.tabs.reload(t.id); n++;
      } catch (_) { /* tab vừa đóng */ }
    }
    return n;
  }
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) check().catch(() => {}); });
  chrome.alarms.get(ALARM).then((a) => { if (!a) chrome.alarms.create(ALARM, { periodInMinutes: 1 }); }).catch(() => {});
  reloadTabs().catch(() => {});
  if (typeof module === 'object' && module.exports) module.exports = { check, reloadTabs, newer };
})(typeof self !== 'undefined' ? self : globalThis);
