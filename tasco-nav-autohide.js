/* b397: thanh điều hướng dưới tự ẩn khi cuộn xuống (đọc nội dung), hiện lại khi kéo lên.
 * - Nghe sự kiện scroll ở pha capture nên bắt được cả trang chính (window) lẫn lớp phủ tự cuộn (Hồ sơ TPAX .tp-ov…).
 * - Chỉ tính khung cuộn lớn (cao >= 60% màn hình), bỏ qua băng chuyền ngang và danh sách nhỏ bên trong.
 * - Chống giật: cộng dồn quãng cuộn theo cùng chiều mới đổi trạng thái; bỏ qua phần nảy (rubber-band) ở đỉnh/đáy;
 *   gần đỉnh trang luôn hiện; sát đáy giữ nguyên (không bật lên khi trang dội); đổi trang / mở lớp phủ / focus vào thanh thì hiện lại.
 * Trạng thái ghi vào #bottomNav[data-autohide=shown|hidden]; hiệu ứng nằm ở tasco-nav-autohide.css.
 */
(function (root) {
  'use strict';
  var HIDE_AFTER = 28;   // px cuộn xuống liên tục mới ẩn
  var SHOW_AFTER = 14;   // px kéo lên liên tục là hiện (phản hồi nhanh hơn khi người dùng muốn bấm)
  var TOP_ZONE = 56;     // gần đỉnh trang: luôn hiện
  var BOTTOM_ZONE = 24;  // sát đáy trang: giữ nguyên trạng thái, bỏ qua phần nảy của iOS

  function create(opts) {
    opts = opts || {};
    var win = opts.window || root;
    var doc = opts.document || win.document;
    var getNav = opts.getNav || function () { return doc.getElementById('bottomNav'); };
    var raf = opts.raf || win.requestAnimationFrame && win.requestAnimationFrame.bind(win) || function (f) { return setTimeout(f, 16); };
    var enabled = opts.enabled || function () {
      try { return !win.matchMedia || win.matchMedia('(max-width: 900px)').matches; } catch (_) { return true; }
    };
    var last = typeof WeakMap === 'function' ? new WeakMap() : null;
    var hidden = false, acc = 0, active = null, queued = null, pending = false;

    function metrics(target) {
      var el = (!target || target === doc || target === win || target === doc.documentElement || target === doc.body) ? (doc.scrollingElement || doc.documentElement) : target;
      var isPage = el === (doc.scrollingElement || doc.documentElement);
      var top = isPage ? (win.scrollY != null ? win.scrollY : el.scrollTop) : el.scrollTop;
      var view = isPage ? (win.innerHeight || el.clientHeight) : el.clientHeight;
      return { el: el, top: top, max: Math.max(0, el.scrollHeight - view), view: view };
    }
    function apply(next) {
      var nav = getNav();
      if (!nav) return;
      if (!nav.hasAttribute('data-autohide')) nav.setAttribute('data-autohide', 'shown');
      if (next === hidden && nav.getAttribute('data-autohide') === (next ? 'hidden' : 'shown')) return;
      hidden = next;
      nav.setAttribute('data-autohide', next ? 'hidden' : 'shown');
      // b399: báo cho phần khác (khung chat AI nghiệp vụ) bám theo thanh: ẩn thì hạ xuống, hiện thì đẩy lên.
      try { doc.documentElement.toggleAttribute('data-nav-hidden', next); } catch (_) {}
    }
    function show() { acc = 0; apply(false); }
    function hide() { acc = 0; apply(true); }

    function step(target) {
      if (!enabled()) { show(); return; }
      var m = metrics(target);
      var innerH = win.innerHeight || m.view;
      if (m.el !== (doc.scrollingElement || doc.documentElement) && m.view < innerH * 0.6) return; // khung cuộn nhỏ
      if (m.max < 80) { if (m.el === active || !active) show(); return; } // trang quá ngắn, không cần ẩn
      var prev = last ? last.get(m.el) : undefined;
      if (last) last.set(m.el, m.top);
      if (m.el !== active) { active = m.el; acc = 0; return; } // đổi khung cuộn: lấy mốc mới
      if (prev == null) return;
      // Phần nảy ở đỉnh/đáy của iOS: không tính.
      if (m.top <= TOP_ZONE) { show(); return; }
      // Chạm đáy và phần nảy ở đáy: giữ nguyên trạng thái (không bật thanh lên khi trang dội lại).
      if (m.top >= m.max - BOTTOM_ZONE || prev >= m.max - BOTTOM_ZONE) { if (m.top > prev && !hidden) hide(); return; }
      if (prev < 0 || prev > m.max) return;
      var d = m.top - prev;
      if (!d) return;
      if ((d > 0) !== (acc > 0)) acc = 0; // đổi chiều: đếm lại từ đầu
      acc += d;
      if (acc > HIDE_AFTER && !hidden) hide();
      else if (acc < -SHOW_AFTER && hidden) show();
    }
    function onScroll(e) {
      queued = e && e.target;
      if (pending) return;
      pending = true;
      raf(function () { pending = false; step(queued); });
    }
    function reset() { active = null; show(); }

    function start() {
      doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
      win.addEventListener('resize', function () { if (!enabled()) show(); }, { passive: true });
      doc.addEventListener('focusin', function (e) { var nav = getNav(); if (nav && e.target && nav.contains(e.target)) show(); });
      try {
        var MO = win.MutationObserver;
        if (MO) {
          var main = doc.getElementById('mainApp');
          if (main) new MO(reset).observe(main, { attributes: true, attributeFilter: ['data-page'] });
          // Chỉ khi mở/đóng lớp phủ toàn màn (Hồ sơ TPAX thêm tp-lock), không phản ứng các class khác của <html>.
          var locked = doc.documentElement.classList.contains('tp-lock');
          new MO(function () { var now = doc.documentElement.classList.contains('tp-lock'); if (now !== locked) { locked = now; reset(); } }).observe(doc.documentElement, { attributes: true, attributeFilter: ['class'] });
        }
      } catch (_) {}
      apply(false);
    }
    return { start: start, step: step, show: show, hide: hide, reset: reset, get hidden() { return hidden; } };
  }

  root.TascoNavAutohide = { create: create };
  if (root.document && !root.__tascoNavAutohideNoStart) {
    var inst = create();
    root.TascoNavAutohide.instance = inst;
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', inst.start, { once: true });
    else inst.start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
