/* Soạn văn bản theo lệnh (tab thứ ba của trang AI nghiệp vụ, chỉ quản trị viên).
   App chỉ tạo việc trong bảng ai_soan_jobs; máy trung gian soạn bằng Antigravity rồi trả file Word về đúng dòng đó. */
(function (root) {
  'use strict';
  const TABLE = 'ai_soan_jobs';
  const LIST = 'id,parent_id,so_hs,bien_xe,mau_ten,yeu_cau,status,buoc,result,created_at,started_at,done_at';
  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const MONEY_KEY = 'Số tiền bồi thường';
  const TEMPLATES = [
    { id: 'tt', name: 'Biên bản thỏa thuận bồi thường', short: 'Thỏa thuận bồi thường', file: 'assets/BM.Thoa-thuan-boi-thuong.docx', need: [['b_ten', 'họ tên Bên B'], ['b_cccd', 'CCCD Bên B'], ['tien', 'số tiền bồi thường']] },
    { id: 'tb', name: 'Thông báo tai nạn và yêu cầu bồi thường', short: 'Thông báo tai nạn, yêu cầu BT', file: 'assets/BM.Tasco.XCG.01.03.docx' },
    { id: 'bb', name: 'Biên bản tai nạn', file: 'assets/BM.Tasco.XCG.01.05.docx' },
  ];
  const FIELDS = [['b_ten', 'Họ tên Bên B', 'Bên B - Họ tên'], ['b_cccd', 'Số CCCD Bên B', 'Bên B - Số CCCD'], ['b_dc', 'Địa chỉ Bên B', 'Bên B - Địa chỉ'],
    ['b_sdt', 'Số điện thoại Bên B', 'Bên B - Số điện thoại'], ['tien', 'Số tiền bồi thường (đồng)', MONEY_KEY], ['khac', 'Thông tin khác', 'Thông tin bổ sung']];
  const CHIPS = [['Đã nhận đủ tiền', 'Bên B đã nhận đủ tiền.'], ['Bỏ người làm chứng', 'Không có người làm chứng, bỏ phần người làm chứng.'], ['Giữ ô tích', 'Giữ nguyên các ô tích như mẫu.']];
  const STEPS = ['Máy trung gian đã nhận', 'AI đang soạn', 'Đối chiếu số liệu với hồ sơ', 'Dựng file Word'];
  const shortName = (name) => TEMPLATES.find((t) => t.name === name)?.short || name;
  const svg = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const I = {
    folder: svg('<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    doc: svg('<path d="M6.5 3h8l4 4v12a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5M8.5 12.5h7M8.5 16h5"/>'),
    chev: svg('<path d="m9 6 6 6-6 6"/>'), ok: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), back: svg('<path d="M19 12H5m6-6-6 6 6 6"/>'),
    spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
    send: svg('<path d="M12 19V5m-6 6 6-6 6 6"/>'), down: svg('<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>'), share: svg('<path d="M12 15V4m-4 4 4-4 4 4M6 12H5v8h14v-8h-1"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'), bell: svg('<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 19.5a2.2 2.2 0 0 0 4 0"/>'),
    warn: svg('<path d="M12 4 3 20h18zM12 10v4m0 3v.01"/>'), trash: svg('<path d="M4 7h16M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'), x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let getClient = null;
  const S = { view: 'form', claim: null, tpl: TEMPLATES[0], ask: '', extra: {}, jobs: null, cur: '', sending: false, err: '' };
  let timer = 0, polling = false, watching = new Set(), hero = null, resultEl = null, renderSeq = 0;

  const client = () => (getClient ? getClient() : null);
  const isAdmin = () => root.TascoFeatures?.isAdmin?.() === true;
  const section = () => document.getElementById('askSection');
  const shown = () => { const s = section(); return !!s && s.classList.contains('sv-on') && !s.hidden && s.style.display !== 'none'; };
  const toast = (text, action) => {
    document.querySelector('.sv-toast')?.remove();
    const el = document.createElement('div');
    el.className = 'sv-toast'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(text) + '</span>' + (action ? '<button type="button">Xem</button>' : '');
    el.querySelector('button')?.addEventListener('click', () => { el.remove(); action(); });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), action ? 9000 : 3800);
  };

  /* ---------- thời gian, số ---------- */
  const two = (n) => String(n).padStart(2, '0');
  const hhmm = (iso) => { const d = new Date(iso); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  const dayKey = (iso) => {
    const d = new Date(iso), now = new Date(), y = new Date(now.getTime() - 86400000);
    if (d.toDateString() === now.toDateString()) return 'HÔM NAY';
    if (d.toDateString() === y.toDateString()) return 'HÔM QUA';
    return two(d.getDate()) + '/' + two(d.getMonth() + 1);
  };
  const money = (v) => { const n = String(v || '').replace(/\D/g, ''); return n ? n.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ''; };
  const active = (j) => j && (j.status === 'pending' || j.status === 'running');
  function badge(j) {
    if (j.status === 'done') return '<span class="sv-badge b-ok">Số liệu khớp</span>';
    if (j.status === 'check') return '<span class="sv-badge b-err">Cần xem lại</span>';
    if (j.status === 'error') return '<span class="sv-badge b-err">Chưa soạn được</span>';
    if (j.status === 'running') return '<span class="sv-badge b-run">Đang soạn</span>';
    return '<span class="sv-badge b-wait">' + (Date.now() - Date.parse(j.created_at) > 90000 ? 'Chờ máy bật' : 'Đang chờ') + '</span>';
  }

  /* ---------- dữ liệu gửi đi ---------- */
  function payloadData() {
    const data = { ...(S.claim?.data || {}) };
    FIELDS.forEach(([k, , label]) => {
      const v = String(S.extra[k] || '').trim();
      if (v) data[label] = k === 'tien' ? money(v) : v;
    });
    return data;
  }
  function checkList(data) {
    const list = [['Số tiền', data[MONEY_KEY]], ['Biển số', data['Biển số xe']], ['Chủ xe', data['Chủ xe']], ['Bên B', data['Bên B - Họ tên']], ['CCCD', data['Bên B - Số CCCD']], ['SĐT', data['Bên B - Số điện thoại']]];
    return list.filter(([, v]) => v).map(([nhan, gt]) => ({ nhan, gt: String(gt) }));
  }
  const missing = () => (S.tpl?.need || []).filter(([k]) => !String(S.extra[k] || '').trim()).map(([, label]) => label);

  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const bytes = (text) => { const s = atob(text); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) u[i] = s.charCodeAt(i); return u; };
  async function templateB64() {
    if (S.tpl.data) return S.tpl.data;
    const res = await fetch('./' + S.tpl.file);
    if (!res.ok) throw Error('Không tải được mẫu.');
    return b64(await res.arrayBuffer());
  }

  /* ---------- bảng việc ---------- */
  async function loadJobs() {
    const cl = client(); if (!cl || !isAdmin()) return;
    const r = await cl.from(TABLE).select(LIST).order('created_at', { ascending: false }).limit(30);
    if (r.error) { S.err = 'Chưa đọc được danh sách: ' + r.error.message; return; }
    S.err = '';
    const before = new Set(watching);
    S.jobs = r.data || [];
    watching = new Set(S.jobs.filter(active).map((j) => j.id));
    S.jobs.filter((j) => before.has(j.id) && !active(j)).forEach(finished);
  }
  function finished(job) {
    if (shown() && S.view === 'status' && S.cur === job.id) {
      if (job.status !== 'error') { S.view = 'form'; paint(); openResult(job.id); }
      return;
    }
    toast((job.status === 'error' ? 'Chưa soạn được: ' : 'Đã soạn xong: ') + job.mau_ten, () => { goHere(); if (job.status === 'error') { S.view = 'status'; S.cur = job.id; paint(); } else openResult(job.id); });
  }
  function schedule() {
    clearTimeout(timer);
    if (!watching.size) return;
    timer = setTimeout(async () => {
      if (!document.hidden && !polling) {
        polling = true;
        try { await loadJobs(); if (shown()) paintLive(); } catch (_) { /* mất mạng: lượt sau */ } finally { polling = false; }
      }
      schedule();
    }, 4000);
  }

  async function insert(row) {
    const r = await client().from(TABLE).insert(row).select(LIST).single();
    if (r.error) throw Error(r.error.message);
    S.jobs = [r.data, ...(S.jobs || [])];
    watching.add(r.data.id); S.cur = r.data.id; S.view = 'status';
    schedule();
    return r.data;
  }
  async function submit() {
    if (S.sending) return;
    const yeu = S.ask.trim();
    if (!yeu) return toast('Anh ghi yêu cầu soạn trước đã.');
    S.sending = true; paint();
    try {
      const data = payloadData();
      await insert({ so_hs: S.claim?.so_hs || '', bien_xe: S.claim?.bien_xe || '', mau_ten: S.tpl.name, mau_b64: await templateB64(), yeu_cau: yeu, du_lieu: data, kiem: checkList(data) });
      S.ask = '';
    } catch (e) { toast('Chưa gửi được: ' + e.message); }
    S.sending = false; paint();
    section()?.scrollIntoView?.({ block: 'start' });
  }
  /* Soạn tiếp từ một bản cũ: giữ mẫu gốc và dữ liệu, thêm yêu cầu mới (yeu rỗng = gửi lại nguyên việc lỗi) */
  async function again(id, yeu) {
    if (S.sending) return;
    S.sending = true;
    try {
      const r = await client().from(TABLE).select('id,parent_id,so_hs,bien_xe,mau_ten,mau_b64,yeu_cau,du_lieu,kiem').eq('id', id).single();
      if (r.error) throw Error(r.error.message);
      const p = r.data;
      await insert({ parent_id: yeu ? p.id : p.parent_id, so_hs: p.so_hs, bien_xe: p.bien_xe, mau_ten: p.mau_ten, mau_b64: p.mau_b64, yeu_cau: yeu || p.yeu_cau, du_lieu: p.du_lieu, kiem: p.kiem });
      closeResult(); paint();
    } catch (e) { toast('Chưa gửi được: ' + e.message); }
    S.sending = false;
  }

  /* ---------- màn trong trang ---------- */
  const row = (icon, small, title, sub, right, attrs) => '<button type="button" class="sv-row" ' + (attrs || '') + '><span class="sv-ico">' + icon + '</span><span class="sv-t">'
    + (small ? '<small>' + esc(small) + '</small>' : '') + '<b>' + esc(title) + '</b>' + (sub ? '<em>' + esc(sub) + '</em>' : '') + '</span>' + (right || '<span class="sv-chev">' + I.chev + '</span>') + '</button>';

  function tabsHtml() {
    return '<div class="sv-tabs" role="tablist" aria-label="Chế độ AI">'
      + '<button type="button" role="tab" data-sv="tab" data-v="ask">Hỏi nghiệp vụ</button><button type="button" role="tab" data-sv="tab" data-v="chat">Trò chuyện</button>'
      + '<button type="button" role="tab" aria-selected="true" class="on">Soạn văn bản</button></div>';
  }
  function formHtml() {
    const c = S.claim, lack = missing(), have = FIELDS.filter(([k]) => String(S.extra[k] || '').trim()).length;
    return '<div class="sv-card">'
      + row(I.folder, 'Hồ sơ', c ? [c.bien_xe, c.ten_kh].filter(Boolean).join(' · ') : 'Chọn hồ sơ', c ? (c.loading ? 'Đang đọc số liệu hồ sơ…' : c.sub) : 'Lấy số liệu từ TPAX (có thể bỏ trống)', '', 'data-sv="claim"')
      + row(I.doc, 'Mẫu', S.tpl.name, S.tpl.data ? 'Mẫu anh tải lên' : '', '', 'data-sv="tpl"') + '</div>'
      + '<div class="sv-card sv-ask"><label class="sv-lab" for="svAsk">Yêu cầu</label>'
      + '<textarea id="svAsk" data-sv-ask rows="3" maxlength="4000" placeholder="Ví dụ: Phần sự việc viết thành đoạn văn tự nhiên, Bên B đã nhận đủ tiền…">' + esc(S.ask) + '</textarea>'
      + '<div class="sv-chips">' + CHIPS.map(([label], i) => '<button type="button" data-sv="chip" data-i="' + i + '">+ ' + esc(label) + '</button>').join('')
      + '<button type="button" data-sv="extra">' + (have ? 'Đã bổ sung ' + have + ' mục' : '+ Bổ sung thông tin') + '</button></div></div>'
      + (lack.length ? '<div class="sv-warn"><span><b>Còn thiếu ' + esc(lack.join(', ')) + '</b>Để trống thì văn bản chừa dấu chấm.</span><button type="button" data-sv="extra">Bổ sung</button></div>' : '')
      + '<button type="button" class="sv-cta" data-sv="send"' + (S.sending || S.claim?.loading ? ' disabled' : '') + '>' + I.spark + '<span>' + (S.sending ? 'Đang gửi…' : 'Soạn văn bản') + '</span></button>'
      + '<p class="sv-foot">Chạy ngầm trên máy trung gian<br>Dữ liệu hồ sơ được gửi tới Google để AI soạn</p>';
  }
  function nowHtml(j) {
    if (!j) return '';
    if (j.status === 'error') return '<div class="sv-err"><span>' + I.warn + '</span><div><b>Chưa soạn được</b><p>' + esc(j.result || 'Không rõ lỗi.') + '</p></div><button type="button" data-sv="retry" data-id="' + esc(j.id) + '">Gửi lại</button></div>';
    if (!active(j)) return '';
    const at = j.status === 'pending' ? 0 : Math.max(2, Number(j.buoc) || 2);   /* đã nhận việc thì bước 1 xong */
    const steps = STEPS.map((name, i) => {
      const n = i + 1, cls = at > n ? 'done' : (at === n || (!at && n === 1) ? 'run' : '');
      return '<div class="' + cls + '"><i>' + (cls === 'done' ? I.ok : '') + '</i>' + (!at && n === 1 ? 'Chờ máy trung gian nhận' : name) + '</div>';
    }).join('');
    return '<div class="sv-now"><div class="eb">ĐANG SOẠN</div><h4>' + esc(j.mau_ten) + '</h4><p>' + esc([j.bien_xe, 'gửi lúc ' + hhmm(j.created_at)].filter(Boolean).join(' · ')) + '</p><div class="sv-steps">' + steps + '</div>'
      + '<div class="sv-note">' + I.bell + '<span>' + (j.result ? esc(j.result) : 'Anh cứ làm việc khác, đang mở app sẽ báo khi xong.') + '</span></div></div>';
  }
  function historyHtml(skip) {
    if (S.err) return '<p class="sv-foot">' + esc(S.err) + '</p>';
    if (!S.jobs) return '<p class="sv-foot">Đang tải lịch sử…</p>';
    const list = S.jobs.filter((j) => j.id !== skip);
    if (!list.length) return '';
    const groups = new Map();
    list.forEach((j) => { const k = dayKey(j.created_at); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(j); });
    return [...groups].map(([k, jobs]) => '<div class="sv-grp">' + k + '</div><div class="sv-card">'
      + jobs.map((j) => row(active(j) ? I.clock : I.doc, '', shortName(j.mau_ten), [j.bien_xe, hhmm(j.created_at)].filter(Boolean).join(' · '), badge(j), 'data-sv="job" data-id="' + esc(j.id) + '"')).join('') + '</div>').join('');
  }
  function liveHtml() {
    if (S.view !== 'status') return historyHtml('');
    const j = (S.jobs || []).find((x) => x.id === S.cur);
    return nowHtml(j) + '<button type="button" class="sv-more" data-sv="new">Soạn văn bản khác</button>' + historyHtml(j?.id);
  }

  function host() {
    const s = section(); if (!s) return null;
    let el = s.querySelector(':scope > .sv');
    if (!el) { el = document.createElement('div'); el.className = 'sv'; s.appendChild(el); }
    return el;
  }
  function paint() {
    const el = host(); if (!el || !section().classList.contains('sv-on')) return;
    el.innerHTML = tabsHtml() + '<div class="sv-body">' + (S.view === 'form' ? formHtml() : '') + '<div data-sv-live>' + liveHtml() + '</div></div>';
  }
  /* Cập nhật trạng thái mà không vẽ lại ô đang gõ */
  function paintLive() {
    const el = host()?.querySelector('[data-sv-live]'); if (!el) return paint();
    const html = liveHtml();
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  function setHero(on) {
    const h = section()?.querySelector('.ws-journey-heading'); if (!h) return;
    const eb = h.querySelector('.ws-journey-eyebrow'), p = h.querySelector('p');
    if (on) {
      if (!hero) hero = [eb?.textContent, p?.textContent];
      if (eb) eb.textContent = 'TRỢ LÝ SOẠN VĂN BẢN';
      if (p) p.textContent = 'Ra lệnh, AI soạn văn bản theo dữ liệu hồ sơ.';
    } else if (hero) {
      if (eb) eb.textContent = hero[0];
      if (p) p.textContent = hero[1];
      hero = null;
    }
  }
  async function open() {
    if (!isAdmin() || !section()) return;
    section().classList.add('sv-on'); setHero(true);
    S.view = 'form'; paint();
    await loadJobs(); paintLive(); schedule();
  }
  function hide() {
    section()?.classList.remove('sv-on'); setHero(false);
    section()?.querySelector(':scope > .sv')?.remove();
  }
  function goHere() {
    if (typeof root.tascoGo === 'function') root.tascoGo('ask'); else root.updateView?.('ask');
    if (!section()?.classList.contains('sv-on')) open();
  }

  /* ---------- tấm chọn: hồ sơ, mẫu, thông tin bổ sung ---------- */
  function sheet(title, body, cls) {
    document.querySelector('.sv-sheet')?.remove();
    const bg = document.createElement('div');
    bg.className = 'dr-sheet-bg sv-sheet ' + (cls || '');
    bg.innerHTML = '<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="dr-sheet-h"><h4>' + esc(title) + '</h4><button type="button" data-x aria-label="Đóng">' + I.x + '</button></div>' + body + '</div>';
    bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-x]')) bg.remove(); });
    document.body.appendChild(bg);
    return bg;
  }
  const claimSub = (r) => [r.ngay_tai_nan ? 'Tai nạn ' + String(r.ngay_tai_nan).slice(0, 10).split('-').reverse().join('/') : '', r.so_hs].filter(Boolean).join(' · ');
  function claimSheet() {
    const bg = sheet('Chọn hồ sơ', '<div class="dr-sheet-s"><input type="search" placeholder="Biển số, tên khách, số hồ sơ" aria-label="Tìm hồ sơ"></div><div class="sv-list" data-list><p class="sv-foot">Đang tải…</p></div>', 'is-tall');
    const input = bg.querySelector('input'), list = bg.querySelector('[data-list]');
    let seq = 0, found = [], wait = 0;
    const load = async () => {
      const mine = ++seq, q = input.value.replace(/[,()%*\\]/g, ' ').trim();
      let query = client().from('tpax_claims').select('so_hs,bien_xe,ten_kh,ngay_tai_nan').eq('in_zone', true);
      if (q) {
        const plate = /^\d{2}\s*[a-z]/i.test(q) ? q.replace(/[^0-9a-z]/gi, '').split('').join('%') : q;
        query = query.or('bien_xe.ilike.%' + plate + '%,so_hs.ilike.%' + q + '%,ten_kh.ilike.%' + q + '%');
      }
      const r = await query.order('ngay_mo', { ascending: false }).limit(30);
      if (mine !== seq || !bg.isConnected) return;
      if (r.error) { list.innerHTML = '<p class="sv-foot">Chưa tải được: ' + esc(r.error.message) + '</p>'; return; }
      found = r.data || [];
      list.innerHTML = (S.claim ? '<button type="button" class="sv-none" data-none>Không dùng hồ sơ nào</button>' : '')
        + (found.map((c, i) => row(I.folder, '', [c.bien_xe, c.ten_kh].filter(Boolean).join(' · ') || c.so_hs, claimSub(c), '', 'data-i="' + i + '"')).join('') || '<p class="sv-foot">Không thấy hồ sơ nào.</p>');
    };
    input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(load, 300); });
    list.addEventListener('click', (e) => {
      if (e.target.closest('[data-none]')) { S.claim = null; bg.remove(); paint(); return; }
      const b = e.target.closest('[data-i]'); if (!b) return;
      bg.remove(); pickClaim(found[Number(b.dataset.i)]);
    });
    load();
  }
  async function pickClaim(c) {
    const claim = { so_hs: c.so_hs, bien_xe: c.bien_xe || '', ten_kh: c.ten_kh || '', sub: claimSub(c), data: {}, loading: true };
    S.claim = claim; paint();
    try { claim.data = await root.TascoTpaxClaims.soanData(c.so_hs); }
    catch (e) { claim.sub = 'Chưa đọc được số liệu, chạm để chọn lại'; toast('Chưa đọc được số liệu hồ sơ: ' + e.message); }
    claim.loading = false;
    if (S.claim === claim) paint();
  }
  function tplSheet() {
    const bg = sheet('Chọn mẫu', '<div class="sv-list">' + TEMPLATES.map((t, i) => row(I.doc, '', t.name, '', S.tpl === t ? '<span class="sv-pick">' + I.ok + '</span>' : '', 'data-i="' + i + '"')).join('')
      + row(I.down, '', 'Mẫu Word khác', 'Tải tệp .docx từ máy (dưới 3 MB)', '', 'data-up') + '<input type="file" accept=".docx,' + DOCX_MIME + '" hidden></div>');
    const file = bg.querySelector('input');
    bg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) { S.tpl = TEMPLATES[Number(b.dataset.i)]; bg.remove(); paint(); } else if (e.target.closest('[data-up]')) file.click();
    });
    file.addEventListener('change', async () => {
      const f = file.files?.[0]; if (!f) return;
      if (!/\.docx$/i.test(f.name) || f.size > 3 * 1024 * 1024) return toast('Chỉ nhận tệp Word .docx dưới 3 MB.');
      S.tpl = { name: f.name.replace(/\.docx$/i, '').slice(0, 180), data: b64(await f.arrayBuffer()) };
      bg.remove(); paint();
    });
  }
  function extraSheet() {
    const bg = sheet('Bổ sung thông tin', '<form class="sv-form">' + FIELDS.map(([k, label]) => '<label><span>' + esc(label) + '</span>'
      + (k === 'khac' ? '<textarea name="' + k + '" rows="3" maxlength="1500">' + esc(S.extra[k] || '') + '</textarea>'
        : '<input name="' + k + '" maxlength="300" autocomplete="off"' + (k === 'tien' || k === 'b_cccd' ? ' inputmode="numeric"' : k === 'b_sdt' ? ' inputmode="tel"' : '') + ' value="' + esc(S.extra[k] || '') + '">') + '</label>').join('')
      + '<button type="submit" class="sv-cta">Xong</button></form>', 'is-tall');
    bg.querySelector('[name=tien]').addEventListener('input', (e) => { e.target.value = money(e.target.value); });
    bg.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      new FormData(e.target).forEach((v, k) => { S.extra[k] = String(v).trim(); });
      bg.remove(); paint();
    });
  }

  /* ---------- màn kết quả ---------- */
  function closeResult() { resultEl?.remove(); resultEl = null; renderSeq += 1; document.documentElement.classList.remove('sv-lock'); }
  async function openResult(id) {
    closeResult();
    const el = document.createElement('div');
    el.className = 'svr'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="svr-in"><div class="svr-top"><button type="button" data-sv="close" aria-label="Quay lại">' + I.back + '</button><div><b>Đang mở…</b></div></div></div>';
    document.body.appendChild(el); resultEl = el; document.documentElement.classList.add('sv-lock');
    const r = await client().from(TABLE).select(LIST + ',ket_qua,docx_b64,pdf_b64').eq('id', id).single();
    if (resultEl !== el) return;
    if (r.error || !r.data?.docx_b64) { closeResult(); toast('Chưa mở được bản soạn' + (r.error ? ': ' + r.error.message : '.')); return; }
    const j = r.data, kq = j.ket_qua || {}, warns = kq.canh_bao || [], checks = kq.kiem || [];
    const secs = Math.max(1, Math.round((Date.parse(j.done_at) - Date.parse(j.started_at || j.created_at)) / 1000)) || 0;
    const file = new File([bytes(j.docx_b64)], j.mau_ten.replace(/[\\/:*?"<>|]+/g, ' ').trim() + (j.bien_xe ? ' ' + j.bien_xe.replace(/[^0-9A-Za-z.-]/g, '') : '') + '.docx', { type: DOCX_MIME });
    el.innerHTML = '<div class="svr-in"><div class="svr-top"><button type="button" data-sv="close" aria-label="Quay lại">' + I.back + '</button><div><b>' + esc(j.mau_ten) + '</b><small>'
      + esc([j.bien_xe, secs ? 'soạn trong ' + (secs < 90 ? secs + ' giây' : Math.round(secs / 60) + ' phút') : ''].filter(Boolean).join(' · ')) + '</small></div>'
      + '<button type="button" data-sv="del" data-id="' + esc(j.id) + '" aria-label="Xoá bản soạn">' + I.trash + '</button></div>'
      + '<div class="svr-ok' + (warns.length ? ' is-warn' : '') + '"><div class="h"><i>' + (warns.length ? I.warn : I.ok) + '</i><div><b>'
      + (warns.length ? 'Cần xem lại trước khi dùng' : (j.so_hs ? 'Số liệu khớp với hồ sơ' : 'Số liệu khớp với yêu cầu')) + '</b><small>Anh vẫn nên đọc lại trước khi in, ký</small></div></div>'
      + (warns.length ? '<ul>' + warns.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '')
      + (checks.length ? '<div class="svr-chips">' + checks.map((c) => '<span class="' + (c.ok ? '' : 'off') + '"' + (c.ok ? '' : ' title="Không thấy trong văn bản"') + '>' + (c.ok ? I.ok : '–') + esc(c.nhan) + '</span>').join('') + '</div>' : '') + '</div>'
      + '<div class="svr-paper"><div class="svr-pages" data-pages><p class="sv-foot">Đang dựng bản xem trước…</p></div><button type="button" data-sv="all">Xem cả văn bản</button></div>'
      + '<div class="svr-btn"><button type="button" data-sv="save">' + I.down + '<span>Tải file Word</span></button><button type="button" data-sv="share">' + I.share + '<span>Chia sẻ</span></button></div>'
      + '<form class="svr-more"><input name="them" maxlength="4000" autocomplete="off" placeholder="Bảo AI sửa thêm… vd: giữ ô tích" aria-label="Yêu cầu sửa thêm"><button type="submit" aria-label="Gửi">' + I.send + '</button></form></div>';
    el.file = file;
    el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = String(new FormData(e.target).get('them') || '').trim();
      if (!v) return;
      goHere(); again(j.id, v);
    });
    preview(el.querySelector('[data-pages]'), j.pdf_b64, file, ++renderSeq);
  }
  async function preview(box, pdf, file, seq) {
    try {
      const L = root.TascoDocLibs;
      if (pdf) {
        const lib = await L.pdf(), doc = await lib.getDocument({ data: bytes(pdf) }).promise;
        if (seq !== renderSeq) return;
        box.textContent = '';
        const all = box.closest('.svr-paper').querySelector('[data-sv=all]');
        all.textContent = doc.numPages > 1 ? 'Xem cả ' + doc.numPages + ' trang' : 'Xem cả trang';
        for (let n = 1; n <= doc.numPages && n <= 12; n += 1) {
          const page = await doc.getPage(n), view = page.getViewport({ scale: 1 });
          const scaled = page.getViewport({ scale: Math.min(3, (box.clientWidth * Math.min(2, root.devicePixelRatio || 1)) / view.width) });
          const canvas = document.createElement('canvas');
          canvas.width = scaled.width; canvas.height = scaled.height;
          await page.render({ canvasContext: canvas.getContext('2d'), viewport: scaled }).promise;
          if (seq !== renderSeq) return;
          box.appendChild(canvas);
        }
        return;
      }
      const docx = await L.docx(), holder = document.createElement('div');
      await docx.renderAsync(file, holder, null, { inWrapper: false, ignoreLastRenderedPageBreak: false, useBase64URL: true });
      if (seq !== renderSeq) return;
      box.textContent = ''; box.appendChild(holder);
      const pageEl = holder.querySelector('section');
      if (pageEl?.offsetWidth) holder.style.zoom = String(Math.min(1, box.clientWidth / pageEl.offsetWidth));
    } catch (_) {
      if (seq === renderSeq) box.innerHTML = '<p class="sv-foot">Chưa dựng được bản xem trước. Anh tải file Word để xem.</p>';
    }
  }
  async function send(file, shareFirst) {
    try {
      if (root.TascoNativeShare && await root.TascoNativeShare(file, { title: file.name })) return;
      if (shareFirst && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function remove(id) {
    if (!root.confirm('Xoá bản soạn này?')) return;
    const r = await client().from(TABLE).delete().eq('id', id);
    if (r.error) return toast('Chưa xoá được: ' + r.error.message);
    S.jobs = (S.jobs || []).filter((j) => j.id !== id);
    closeResult(); paintLive();
  }

  /* ---------- sự kiện ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-sv]'); if (!b) return;
    const k = b.dataset.sv;
    if (k === 'open') open();
    else if (k === 'tab') { const v = b.dataset.v; hide(); document.querySelector('#askSection .ak-seg [data-ak="kind"][data-v="' + v + '"]')?.click(); }
    else if (k === 'claim') claimSheet();
    else if (k === 'tpl') tplSheet();
    else if (k === 'extra') extraSheet();
    else if (k === 'send') submit();
    else if (k === 'new') { S.view = 'form'; paint(); }
    else if (k === 'retry') again(b.dataset.id, '');
    else if (k === 'job') {
      const j = (S.jobs || []).find((x) => x.id === b.dataset.id); if (!j) return;
      if (j.status === 'done' || j.status === 'check') openResult(j.id);
      else { S.view = 'status'; S.cur = j.id; paint(); }
    } else if (k === 'chip') {
      const text = CHIPS[Number(b.dataset.i)][1];
      if (!S.ask.includes(text)) S.ask = (S.ask.trim() ? S.ask.trim() + ' ' : '') + text;
      const ta = host()?.querySelector('[data-sv-ask]'); if (ta) ta.value = S.ask;
    } else if (k === 'close') closeResult();
    else if (k === 'del') remove(b.dataset.id);
    else if (k === 'save') send(resultEl.file, false);
    else if (k === 'share') send(resultEl.file, true);
    else if (k === 'all') { b.closest('.svr-paper').classList.toggle('is-open'); b.textContent = b.closest('.svr-paper').classList.contains('is-open') ? 'Thu gọn' : 'Xem cả văn bản'; }
  });
  document.addEventListener('input', (e) => { if (e.target.matches?.('[data-sv-ask]')) S.ask = e.target.value; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && watching.size) schedule(); });

  /* ---------- nút tab thứ ba, quyền quản trị ---------- */
  const tabHtml = () => (isAdmin() ? '<button type="button" role="tab" aria-selected="false" aria-pressed="false" data-sv="open">Soạn văn bản</button>' : '');
  function access() {
    const seg = section()?.querySelector('.ak-seg');
    if (!isAdmin()) {
      seg?.querySelector('[data-sv]')?.remove(); seg?.classList.remove('is-3');
      if (section()?.classList.contains('sv-on')) hide();
      closeResult(); document.querySelector('.sv-sheet')?.remove();
      Object.assign(S, { view: 'form', claim: null, tpl: TEMPLATES[0], ask: '', extra: {}, jobs: null, cur: '' });
      watching = new Set(); clearTimeout(timer);
      return;
    }
    if (seg && !seg.querySelector('[data-sv]')) { seg.insertAdjacentHTML('beforeend', tabHtml()); seg.classList.add('is-3'); }
    /* Còn việc đang soạn từ lần mở trước: theo dõi tiếp để báo khi xong */
    if (S.jobs === null && client()) loadJobs().then(schedule, () => {});
  }
  root.addEventListener('tasco:cloud-access', () => setTimeout(access, 0));

  root.TascoSoan = { configure(o) { if (typeof o?.client === 'function') getClient = o.client; }, open, tabHtml };
})(window);
