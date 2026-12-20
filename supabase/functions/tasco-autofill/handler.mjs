// Tự bổ sung thông tin tai nạn (GPLX, đăng kiểm) từ ảnh giấy tờ GĐV đã đẩy lên Drive của hồ sơ.
//  POST { so_hs, want:[gplx_so,...] }  (admin)  -> tạo dòng tpax_autofill 'running', trả {id}; AI đọc ảnh chạy nền rồi ghi result.
// Chỉ ĐỀ XUẤT: không ghi gì lên TPAX. Người dùng duyệt trong app thì app mới gửi lệnh accident_edit (extension kiểm tra xung đột rồi lưu).
export const WANT_KEYS = ['gplx_so', 'gplx_hang', 'gplx_hieu_luc', 'gplx_het_han', 'dangkiem_so', 'dangkiem_hieu_luc', 'dangkiem_het_han'];
export const LABEL = { gplx_so: 'Số GPLX', gplx_hang: 'Hạng GPLX', gplx_hieu_luc: 'Ngày cấp GPLX', gplx_het_han: 'Ngày hết hạn GPLX', dangkiem_so: 'Số đăng kiểm', dangkiem_hieu_luc: 'Đăng kiểm từ ngày', dangkiem_het_han: 'Đăng kiểm đến ngày' };
export const MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
const MAX_IMAGES = 8, MAX_BYTES = 6 * 1024 * 1024, MIN_CONF = 0.6;
const FILE_ID_RE = /^[A-Za-z0-9_-]{10,100}$/;
const HANG = /^(A1|A2|A3|A4|A|B1|B2|B|C1|C|D1|D2|D|E|F|BE|C1E|CE|D1E|D2E|DE|FB2|FC|FD|FE)$/;
const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
class HttpError extends Error { constructor(status, code, message) { super(message); Object.assign(this, { status, code }); } }

const plateKey = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const realDate = d => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d || ''); if (!m) return false;
  const x = new Date(+m[3], +m[2] - 1, +m[1]); return x.getFullYear() === +m[3] && x.getMonth() === +m[2] - 1 && x.getDate() === +m[1];
};
const dkey = d => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d); return m ? +(m[3] + m[2] + m[1]) : 0; };
const cleanDate = v => { const t = String(v || '').trim().replace(/[.\-]/g, '/'); const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t); if (!m) return ''; const d = m[1].padStart(2, '0') + '/' + m[2].padStart(2, '0') + '/' + m[3]; return realDate(d) ? d : ''; };
const num = v => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; };

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    images: { type: 'ARRAY', items: { type: 'OBJECT', properties: { i: { type: 'INTEGER' }, loai: { type: 'STRING', enum: ['gplx', 'dang_kiem', 'dang_ky', 'cccd', 'khac'] }, conf: { type: 'NUMBER' } }, required: ['i', 'loai', 'conf'] } },
    gplx: { type: 'OBJECT', nullable: true, properties: { image: { type: 'INTEGER' }, so: { type: 'STRING', nullable: true }, hang: { type: 'STRING', nullable: true }, ngay_cap: { type: 'STRING', nullable: true }, ngay_het_han: { type: 'STRING', nullable: true }, conf: { type: 'NUMBER' } }, required: ['image', 'conf'] },
    dang_kiem: { type: 'OBJECT', nullable: true, properties: { image: { type: 'INTEGER' }, so: { type: 'STRING', nullable: true }, tu_ngay: { type: 'STRING', nullable: true }, den_ngay: { type: 'STRING', nullable: true }, bien_so: { type: 'STRING', nullable: true }, conf: { type: 'NUMBER' } }, required: ['image', 'conf'] },
  },
  required: ['images'],
};
export const PROMPT = `Bạn đọc ảnh giấy tờ xe ở Việt Nam cho hồ sơ bồi thường. Các ảnh được đánh số 0,1,2... theo thứ tự gửi.
1) Với MỖI ảnh, xếp loại: gplx (giấy phép lái xe), dang_kiem (giấy chứng nhận kiểm định hoặc tem kiểm định), dang_ky (cà vẹt/giấy đăng ký xe), cccd, hoặc khac (ảnh khác, mờ, không đọc được). conf là độ chắc chắn 0..1.
2) Nếu có ảnh GPLX rõ nét: đọc "gplx" gồm số GPLX (chuỗi liền, bỏ khoảng trắng), hạng (ví dụ B2, C, D), ngày cấp (Date of issue), ngày hết hạn (Có giá trị đến / Expires). Ngày viết dd/mm/yyyy.
3) Nếu có ảnh đăng kiểm: đọc "dang_kiem" gồm số (số seri/số tem/số giấy kiểm định), tu_ngay (ngày kiểm định/ngày cấp), den_ngay (hạn kiểm định đến), bien_so nếu thấy trên giấy.
QUY TẮC: Chỉ ghi giá trị nhìn thấy rõ trong ảnh. Không suy đoán, không điền theo thông thường. Trường nào không rõ thì để null. conf phản ánh độ rõ của chính ảnh đó. Chỉ trả JSON.`;

export function sanitize(raw, files, plate, want) {
  const out = { fields: {}, classes: [], warnings: [] };
  const imgs = Array.isArray(raw?.images) ? raw.images : [];
  for (const x of imgs) { const f = files[x?.i]; if (f) out.classes.push({ name: f.name, file_id: f.drive_file_id, loai: x.loai, conf: num(x.conf) }); }
  const set = (key, value, conf, fi) => {
    if (!want.includes(key) || !value || conf < MIN_CONF) return;
    const f = files[fi]; out.fields[key] = { value, conf, label: LABEL[key], name: f ? f.name : '', file_id: f ? f.drive_file_id : '' };
  };
  const g = raw?.gplx;
  if (g && typeof g === 'object') {
    const conf = num(g.conf), so = String(g.so || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), hang = String(g.hang || '').toUpperCase().replace(/\s+/g, '');
    const cap = cleanDate(g.ngay_cap), het = cleanDate(g.ngay_het_han), today = +(new Date().toISOString().slice(0, 10).replace(/-/g, ''));
    if (/^[A-Z0-9]{6,15}$/.test(so)) set('gplx_so', so, conf, g.image);
    if (HANG.test(hang)) set('gplx_hang', hang, conf, g.image);
    if (cap && dkey(cap) <= today) set('gplx_hieu_luc', cap, conf, g.image);
    if (het && (!cap || dkey(het) > dkey(cap))) set('gplx_het_han', het, conf, g.image);
  }
  const d = raw?.dang_kiem;
  if (d && typeof d === 'object') {
    const conf = num(d.conf), p = plateKey(d.bien_so);
    if (p && plate && p !== plate) out.warnings.push('Biển số trên giấy đăng kiểm (' + d.bien_so + ') không khớp biển số hồ sơ, đã bỏ qua phần đăng kiểm.');
    else {
      if (!p) out.warnings.push('Giấy đăng kiểm không thấy biển số để đối chiếu, hãy kiểm tra kỹ trước khi duyệt.');
      const so = String(d.so || '').replace(/\s+/g, '').toUpperCase(), tu = cleanDate(d.tu_ngay), den = cleanDate(d.den_ngay);
      if (/^[A-Z0-9\-\/]{4,20}$/.test(so)) set('dangkiem_so', so, conf, d.image);
      if (tu) set('dangkiem_hieu_luc', tu, conf, d.image);
      if (den && (!tu || dkey(den) > dkey(tu))) set('dangkiem_het_han', den, conf, d.image);
    }
  }
  return out;
}

export function createHandler({ createClient, env, fetchImpl = globalThis.fetch, waitUntil = () => {} }) {
  let tokenCache = null;
  return async req => {
    const origin = req.headers.get('origin');
    const allowed = (env('ALLOWED_ORIGINS') || 'https://huyho711997-lgtm.github.io,https://tra-cuu-phu-tung-pro.vercel.app').split(',').map(s => s.trim()).filter(Boolean);
    const cors = { Vary: 'Origin', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', ...(origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}) };
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Chỉ hỗ trợ POST.');
      if (origin && !allowed.includes(origin)) throw new HttpError(403, 'ORIGIN_DENIED', 'Nguồn truy cập không được hỗ trợ.');
      const supaUrl = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
      if (!supaUrl || !serviceKey) throw new HttpError(503, 'NOT_CONFIGURED', 'Backend chưa được cấu hình.');
      const service = createClient(supaUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const token = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) throw new HttpError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập lại.');
      if (Number(req.headers.get('content-length') || 0) > 8 * 1024) throw new HttpError(413, 'BODY_TOO_LARGE', 'Dữ liệu gửi lên quá lớn.');
      const { data: auth, error: ae } = await service.auth.getUser(token);
      if (ae || !uuid(auth?.user?.id)) throw new HttpError(401, 'UNAUTHENTICATED', 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
      const actor = auth.user.id;
      const { data: prof } = await service.from('user_profiles').select('role,status').eq('id', actor).maybeSingle();
      if (prof?.status !== 'active') throw new HttpError(403, 'ACCESS_DENIED', 'Tài khoản chưa được cấp quyền hoặc đã bị khóa.');
      if (prof.role !== 'admin') throw new HttpError(403, 'ADMIN_ONLY', 'Chỉ tài khoản quản trị mới dùng được tính năng tự bổ sung.');
      const body = await req.json().catch(() => null);
      const so = String(body?.so_hs || '');
      const want = [...new Set(Array.isArray(body?.want) ? body.want.map(String) : [])].filter(k => WANT_KEYS.includes(k));
      if (!/^[A-Za-z0-9][A-Za-z0-9/_.-]{5,59}$/.test(so) || !want.length) throw new HttpError(400, 'INVALID_INPUT', 'Thiếu số hồ sơ hoặc danh sách trường cần bổ sung.');
      const { data: claim } = await service.from('tpax_claims').select('so_hs,bien_xe').eq('so_hs', so).maybeSingle();
      if (!claim) throw new HttpError(404, 'CLAIM_NOT_FOUND', 'Không tìm thấy hồ sơ này.');
      // Mỗi hồ sơ chỉ chạy 1 lần tại một thời điểm (tránh bấm liên tiếp tốn lượt AI).
      const since = new Date(Date.now() - 3 * 60000).toISOString();
      const { data: busy } = await service.from('tpax_autofill').select('id').eq('so_hs', so).eq('status', 'running').gte('created_at', since).limit(1);
      if (busy?.length) return reply({ id: busy[0].id, reused: true });
      const { data: row, error: ie } = await service.from('tpax_autofill').insert({ so_hs: so, want, status: 'running', created_by: actor }).select('id').single();
      if (ie || !row) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không tạo được yêu cầu.');
      const finish = (patch) => service.from('tpax_autofill').update({ ...patch, done_at: new Date().toISOString() }).eq('id', row.id);
      const job = (async () => {
        try { const r = await run({ service, claim, want, actor, env, fetchImpl, tokenRef: { get: () => tokenCache, set: v => { tokenCache = v; } } }); await finish({ status: 'done', result: r.result, msg: r.msg }); }
        catch (e) { await finish({ status: 'error', msg: String(e?.message || e).slice(0, 300) }); }
      })();
      waitUntil(job);
      if (!globalThis.EdgeRuntime && waitUntil.length === 0) await job;
      return reply({ id: row.id });
    } catch (e) {
      if (e instanceof HttpError) return reply({ error: e.message, code: e.code }, e.status);
      console.log(JSON.stringify({ fn: 'tasco-autofill', err: String(e?.message || e) }));
      return reply({ error: 'Máy chủ chưa xử lý được yêu cầu.', code: 'SERVER_ERROR' }, 500);
    }
  };
}

async function run({ service, claim, want, actor, env, fetchImpl, tokenRef }) {
  const { data: files } = await service.from('tpax_claim_files').select('drive_file_id,name,mime,size,created_at').eq('so_hs', claim.so_hs).eq('category', 'ho_so').like('mime', 'image/%').order('created_at', { ascending: true }).limit(40);
  const list = (files || []).filter(f => FILE_ID_RE.test(f.drive_file_id) && Number(f.size) <= MAX_BYTES).slice(-MAX_IMAGES);
  if (!list.length) return { result: { fields: {}, classes: [], warnings: [] }, msg: 'Hồ sơ chưa có ảnh giấy tờ nào trên Drive.' };
  // Drive
  const { data: cfg } = await service.from('tasco_drive_config').select('*').eq('id', 1).maybeSingle();
  if (!cfg?.refresh_token) throw new Error('Quản trị viên chưa kết nối Google Drive.');
  let at = tokenRef.get();
  if (!at || at.key !== cfg.refresh_token || at.exp < Date.now() + 60000) {
    const r = await fetchImpl('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cfg.client_id, client_secret: cfg.client_secret, grant_type: 'refresh_token', refresh_token: cfg.refresh_token }), signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.access_token) throw new Error('Google từ chối truy cập Drive, cần kết nối lại.');
    at = { key: cfg.refresh_token, token: d.access_token, exp: Date.now() + (Number(d.expires_in) || 3000) * 1000 }; tokenRef.set(at);
  }
  const parts = [{ text: PROMPT }];
  const used = [];
  for (const f of list) {
    try {
      const r = await fetchImpl('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(f.drive_file_id) + '?alt=media', { headers: { Authorization: 'Bearer ' + at.token }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) { await r.arrayBuffer().catch(() => null); continue; }
      const buf = new Uint8Array(await r.arrayBuffer()); if (!buf.length || buf.length > MAX_BYTES) continue;
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      parts.push({ text: 'Ảnh ' + used.length + ':' }, { inlineData: { mimeType: f.mime, data: btoa(bin) } }); used.push(f);
    } catch (_) { /* bỏ qua tệp lỗi */ }
  }
  if (!used.length) throw new Error('Không tải được ảnh nào từ Drive.');
  // Gemini: dùng key của tài khoản admin đang bấm (cùng kho key với các tính năng AI khác của app)
  const rate = await service.rpc('kgpt_ai_consume_rate', { p_user_id: actor, p_category: 'ai' });
  if (rate.error) throw new Error('Không kiểm tra được hạn mức AI.');
  if (!rate.data) throw new Error('Đã đạt hạn mức AI, hãy thử lại sau ít phút.');
  const cred = await service.rpc('kgpt_ai_credentials', { p_user_id: actor });
  const keys = String(cred.data?.gemini?.key || '').split(/[\s,;]+/).filter(Boolean);
  if (!keys.length) throw new Error('Tài khoản chưa được cấp key Gemini.');
  const body = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: SCHEMA } });
  let raw = null, model = '', lastStatus = 0;
  outer: for (const key of keys) for (const m of MODELS) {
    let r; try { r = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(90000) }); } catch (_) { continue; }
    lastStatus = r.status;
    if (!r.ok) { await r.arrayBuffer().catch(() => null); if ([401, 403, 429].includes(r.status)) continue outer; continue; }
    const p = await r.json().catch(() => null);
    const text = p?.candidates?.[0]?.content?.parts?.map(x => x.text || '').join('') || '';
    try { raw = JSON.parse(text); model = m; break outer; } catch (_) { continue; }
  }
  if (!raw) throw new Error('AI chưa đọc được ảnh (mã ' + lastStatus + '). Hãy thử lại sau.');
  const result = sanitize(raw, used, plateKey(claim.bien_xe), want); result.model = model; result.images = used.length;
  const n = Object.keys(result.fields).length;
  return { result, msg: n ? 'Đọc được ' + n + ' thông tin từ ' + used.length + ' ảnh.' : 'Không đọc rõ được thông tin cần bổ sung từ ' + used.length + ' ảnh giấy tờ.' };
}
