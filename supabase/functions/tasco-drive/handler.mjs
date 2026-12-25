// Đẩy video/tệp nặng lên Google Drive của quản trị viên (OAuth, scope drive.file) cho app TASCO DLK.
//  GET  ?code&state       Google chuyển hướng về sau khi admin đồng ý -> đổi mã lấy refresh token, tạo thư mục, quay lại app.
//  POST action=status       (mọi tài khoản đang hoạt động) đã kết nối chưa, thư mục đích.
//  POST action=save-config  (admin) lưu Client ID + Client secret của OAuth client.
//  POST action=auth-url     (admin) tạo đường dẫn đăng nhập Google (state dùng 1 lần, 10 phút).
//  POST action=session      (mọi tài khoản đang hoạt động) mở phiên upload resumable -> trình duyệt đẩy từng khúc thẳng lên Google.
//  POST action=disconnect   (admin) xoá kết nối.
//  POST action=session + claim/category   tải tệp vào thư mục của hồ sơ TPAX (Dữ liệu TPAX/<số hồ sơ>/<Giấy tờ | Ảnh tổn thất>).
//  POST action=delete-file fileId         xóa tệp (thùng rác Drive + danh sách).
//  POST action=commit items:[{ticket,fileId}]  (app iPhone, không cần đăng nhập) ghi ảnh đã tải nền vào danh sách hồ sơ theo phiếu do action=session cấp.
//  POST action=download fileId            (mọi tài khoản đang hoạt động) đọc tệp đã đăng ký ở tpax_claim_files.
//  POST action=thumb fileId, size         (như download) ảnh thu nhỏ do Drive tạo sẵn, cho lưới ảnh.
// Client secret + refresh token chỉ nằm trong bảng tasco_drive_config (RLS khóa, chỉ service role đọc), không bao giờ gửi xuống app.
// drive.file: video nặng; spreadsheets: lịch trực đồng bộ 2 chiều với Google Sheet (Edge Function tasco-duty).
const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/spreadsheets';
const FOLDER_NAME = 'Tasco DLK - Video';
const CLAIM_ROOT = 'Dữ liệu TPAX'; // thư mục chính nằm ngay trong Drive của admin
const CLAIM_CATS = { ho_so: 'Giấy tờ', ton_that: 'Ảnh tổn thất' };
const CLAIM_RE = /^[A-Za-z0-9][A-Za-z0-9/_.-]{5,59}$/;
const MAX_DOWNLOAD = 25 * 1024 * 1024;
const FILE_ID_RE = /^[A-Za-z0-9_-]{10,100}$/;
const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_SIZE = 4 * 1024 * 1024 * 1024;
const ID_RE = /^[A-Za-z0-9._~-]{20,300}\.apps\.googleusercontent\.com$/;
const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

class HttpError extends Error {
  constructor(status, code, message, extra = {}) { super(message); Object.assign(this, { status, code, ...extra }); }
}

const rateLimited = (status, text) => status === 429 || (status === 403 && /rateLimitExceeded/i.test(text));
const busyError = status => new HttpError(429, 'RATE_LIMITED', 'Google Drive đang giới hạn tốc độ. Hãy thử lại sau ít giây.', { googleStatus: status });

const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const randomState = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const safeEqual = (a, b) => {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
function jwtEmail(idToken) {
  try {
    const part = String(idToken || '').split('.')[1];
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const email = JSON.parse(json)?.email;
    return typeof email === 'string' ? email.slice(0, 200) : '';
  } catch (_) { return ''; }
}
// Tên tệp an toàn: bỏ ký tự điều khiển và dấu / \, giới hạn độ dài.
export const cleanName = (name, fallback = 'video.mp4') => {
  const n = String(name || '').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150);
  return n || fallback;
};

// b239: phiếu tải nền. App iPhone tải ảnh khi người dùng đã thoát app nên lúc xong có thể không còn phiên đăng nhập;
// máy chủ ký sẵn đúng hồ sơ, loại, tên, dung lượng, người tải và thư mục đích. Phiếu chỉ ghi được đúng tệp đó, hết hạn sau 8 ngày.
const TICKET_MS = 8 * 86400 * 1000;
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ticketSig = async (secret, part) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('tpax-tai-nen:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(part))));
};
export async function makeTicket(secret, data) {
  const part = b64u(new TextEncoder().encode(JSON.stringify({ ...data, x: Date.now() + TICKET_MS })));
  return part + '.' + await ticketSig(secret, part);
}
export async function readTicket(secret, ticket) {
  const [part, sig, more] = String(ticket || '').split('.');
  if (!part || !sig || more !== undefined || part.length > 4000 || !safeEqual(await ticketSig(secret, part), sig)) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    return d.x > Date.now() ? d : null;
  } catch (_) { return null; }
}

export function createHandler({ createClient, env, fetchImpl = globalThis.fetch }) {
  let tokenCache = null; // { token, exp } access token trong bộ nhớ instance
  // b226: mã thư mục hồ sơ đã tìm được, nhớ 2 phút trong bộ nhớ instance. Trước đây mỗi ảnh tìm lại 3 thư mục nên mất ~2 giây mới mở được phiên tải.
  // Giữ promise (không phải giá trị) để nhiều ảnh đến cùng lúc chỉ tìm / tạo thư mục một lần, không sinh thư mục trùng tên.
  const folderCache = new Map(); // khóa -> { exp, id: Promise<string> }
  return async req => {
    const origin = req.headers.get('origin');
    const allowed = (env('ALLOWED_ORIGINS') || 'https://huyho711997-lgtm.github.io,https://tra-cuu-phu-tung-pro.vercel.app').split(',').map(s => s.trim()).filter(Boolean);
    const cors = { Vary: 'Origin', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      ...(origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}) };
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    const appUrl = (env('APP_URL') || 'https://huyho711997-lgtm.github.io/tra-cuu-phu-tung/mobile.html').trim();
    const back = result => new Response(null, { status: 302, headers: { Location: appUrl + (appUrl.includes('?') ? '&' : '?') + 'drive=' + encodeURIComponent(result), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const reqUrl = new URL(req.url);
    const supaUrl = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
    // Đường dẫn công khai mà Google gọi lại: phải khớp đúng "Authorized redirect URI" admin đã khai trên Google Cloud.
    const redirectUri = supaUrl ? supaUrl.replace(/\/$/, '') + '/functions/v1/tasco-drive' : '';
    const service = supaUrl && serviceKey ? createClient(supaUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
    const readConfig = async () => {
      const { data, error } = await service.from('tasco_drive_config').select('*').eq('id', 1).maybeSingle();
      if (error) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không đọc được cấu hình Drive. Hãy thử lại sau.');
      return data || null;
    };
    const writeConfig = async patch => {
      const { error } = await service.from('tasco_drive_config').upsert({ id: 1, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (error) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không lưu được cấu hình Drive. Hãy thử lại sau.');
    };
    const google = async (url, init, label) => {
      try { return await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(20000), ...init }); }
      catch (_) { throw new HttpError(504, 'GOOGLE_UNAVAILABLE', 'Không kết nối được Google (' + label + '). Hãy thử lại.'); }
    };
    const exchange = async (cfg, params) => {
      const res = await google('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: cfg.client_id, client_secret: cfg.client_secret, ...params }) }, 'token');
      const data = await res.json().catch(() => ({}));
      return { res, data };
    };
    const accessToken = async cfg => {
      if (tokenCache && tokenCache.key === cfg.refresh_token && tokenCache.exp > Date.now() + 60000) return tokenCache.token;
      const { res, data } = await exchange(cfg, { grant_type: 'refresh_token', refresh_token: cfg.refresh_token });
      if (!res.ok || !data.access_token) {
        if (data.error === 'invalid_grant') { await writeConfig({ refresh_token: null, connected_at: null }); tokenCache = null; throw new HttpError(409, 'DRIVE_RECONNECT', 'Kết nối Google Drive đã hết hiệu lực. Quản trị viên hãy kết nối lại.'); }
        throw new HttpError(502, 'GOOGLE_ERROR', 'Google từ chối cấp quyền truy cập Drive.', { googleStatus: res.status });
      }
      tokenCache = { key: cfg.refresh_token, token: data.access_token, exp: Date.now() + (Number(data.expires_in) || 3000) * 1000 };
      return data.access_token;
    };
    const createFolder = async token => {
      const res = await google('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }) }, 'tạo thư mục');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new HttpError(502, 'GOOGLE_ERROR', 'Không tạo được thư mục trên Drive (Google trả mã ' + res.status + '). Kiểm tra đã bật Google Drive API chưa.', { googleStatus: res.status });
      return String(data.id);
    };

    // Tìm thư mục con theo tên trong thư mục cha (chỉ thấy thư mục do app tạo vì scope drive.file); chưa có thì tạo.
    const findOrCreateFolder = async (at, name, parent) => {
      const q = "name = '" + name.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "' and '" + parent + "' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false";
      const found = await google('https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id)&q=' + encodeURIComponent(q), { headers: { Authorization: 'Bearer ' + at } }, 'tìm thư mục');
      // Tìm không được (Google bận, lỗi) khác với chưa có: tạo luôn sẽ sinh thư mục trùng tên
      if (!found.ok) {
        const text = await found.text().catch(() => '');
        if (rateLimited(found.status, text)) throw busyError(found.status);
        throw new HttpError(502, 'GOOGLE_ERROR', 'Không tìm được thư mục hồ sơ trên Drive (mã ' + found.status + ').', { googleStatus: found.status });
      }
      const fj = await found.json().catch(() => ({}));
      if (fj.files?.[0]?.id) return String(fj.files[0].id);
      const res = await google('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: [parent], mimeType: 'application/vnd.google-apps.folder' }) }, 'tạo thư mục hồ sơ');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new HttpError(502, 'GOOGLE_ERROR', 'Không tạo được thư mục hồ sơ trên Drive (mã ' + res.status + ').', { googleStatus: res.status });
      return String(data.id);
    };

    const claimFolder = (cfg, claim, cat) => {
      const key = [cfg.account_email || '', cfg.connected_at || '', claim, cat].join('|'), hit = folderCache.get(key);
      if (hit && hit.exp > Date.now()) return hit.id;
      const id = (async () => {
        const at = await accessToken(cfg);
        const rootId = await findOrCreateFolder(at, CLAIM_ROOT, 'root');
        const claimId = await findOrCreateFolder(at, claim.replace(/\//g, '_'), rootId);
        return findOrCreateFolder(at, CLAIM_CATS[cat], claimId);
      })();
      if (folderCache.size >= 200) folderCache.delete(folderCache.keys().next().value);
      folderCache.set(key, { exp: Date.now() + 2 * 60000, id });
      id.catch(() => { if (folderCache.get(key)?.id === id) folderCache.delete(key); });
      return id;
    };
    const forgetClaimFolder = (claim, cat) => { for (const k of folderCache.keys()) if (k.endsWith('|' + claim + '|' + cat)) folderCache.delete(k); };

    // Mỗi tệp trả {ok} hoặc {ok:false, retry, error}; retry = lỗi tạm thời, app gửi lại phiếu sau.
    const commitUploads = async list => {
      if (!Array.isArray(list) || !list.length || list.length > 20) throw new HttpError(400, 'INVALID_INPUT', 'Danh sách tệp không hợp lệ.');
      const no = (error, retry = false) => ({ ok: false, retry, error });
      const tickets = await Promise.all(list.map(i => FILE_ID_RE.test(String(i?.fileId || '')) ? readTicket(serviceKey, i.ticket) : null));
      if (!tickets.some(Boolean)) return list.map(() => no('Phiếu tải lên không hợp lệ hoặc đã hết hạn.'));
      const cfg = await readConfig();
      if (!cfg?.refresh_token) return list.map(() => no('Quản trị viên chưa kết nối Google Drive.', true));
      const users = [...new Set(tickets.filter(Boolean).map(t => t.u))], allowedUsers = new Set();
      for (const u of users) {
        const { data, error } = await service.from('user_profiles').select('role,status').eq('id', u).maybeSingle();
        if (error) return list.map(() => no('Chưa kiểm tra được tài khoản.', true));
        if (data?.status === 'active' && data.role === 'admin') allowedUsers.add(u);
      }
      const at = await accessToken(cfg);
      return Promise.all(list.map(async (item, k) => {
        const t = tickets[k], fileId = String(item?.fileId || '');
        if (!t) return no('Phiếu tải lên không hợp lệ hoặc đã hết hạn.');
        if (!allowedUsers.has(t.u)) return no('Tài khoản không còn quyền thêm ảnh vào hồ sơ.');
        try {
          const res = await google('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=id,name,size,parents,trashed', { headers: { Authorization: 'Bearer ' + at } }, 'kiểm tra tệp');
          if (!res.ok) { await res.arrayBuffer?.().catch(() => null); return res.status === 404 ? no('Không thấy tệp trên Drive.') : no('Google đang bận.', true); }
          const f = await res.json().catch(() => ({}));
          if (f.trashed || Number(f.size) !== t.s || !f.parents?.includes(t.f)) return no('Tệp trên Drive không khớp phiếu tải lên.');
          const { error } = await service.from('tpax_claim_files').upsert({ so_hs: t.c, category: t.k, name: String(f.name || t.n).slice(0, 200), mime: t.m, size: t.s, drive_file_id: fileId, uploaded_by: t.u, uploaded_by_email: t.e || null }, { onConflict: 'drive_file_id', ignoreDuplicates: true });
          if (error) return error.code === '23503' ? no('Hồ sơ không còn trong danh sách TPAX.') : no('Chưa ghi được vào danh sách.', true);
          return { ok: true };
        } catch (_) { return no('Google đang bận.', true); }
      }));
    };

    try {
      if (!service || !redirectUri) throw new HttpError(503, 'NOT_CONFIGURED', 'Backend chưa được cấu hình.');

      /* ---------- Google chuyển hướng về ---------- */
      if (req.method === 'GET') {
        const code = reqUrl.searchParams.get('code'), state = reqUrl.searchParams.get('state'), gerr = reqUrl.searchParams.get('error');
        if (gerr) return back(gerr === 'access_denied' ? 'denied' : 'error');
        if (!code || !state) return back('error');
        const cfg = await readConfig();
        const fresh = cfg?.pending_state_at && Date.now() - new Date(cfg.pending_state_at).getTime() < STATE_TTL_MS;
        if (!cfg || !fresh || !safeEqual(cfg.pending_state, state) || !cfg.client_id || !cfg.client_secret) return back('expired');
        await writeConfig({ pending_state: null, pending_state_at: null }); // dùng 1 lần
        const { res, data } = await exchange(cfg, { grant_type: 'authorization_code', code, redirect_uri: redirectUri });
        if (!res.ok || !data.access_token) return back(data.error === 'invalid_client' ? 'client' : 'error');
        const refresh = data.refresh_token || cfg.refresh_token;
        if (!refresh) return back('norefresh');
        let folder = cfg.folder_id;
        // Thư mục cũ có thể đã bị xoá: kiểm tra, không còn thì tạo lại.
        if (folder) {
          const chk = await google('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(folder) + '?fields=id,trashed', { headers: { Authorization: 'Bearer ' + data.access_token } }, 'kiểm tra thư mục');
          const info = chk.ok ? await chk.json().catch(() => ({})) : {};
          if (!chk.ok || info.trashed) folder = null; else await chk.arrayBuffer?.().catch(() => null);
        }
        if (!folder) folder = await createFolder(data.access_token);
        tokenCache = null;
        await writeConfig({ refresh_token: refresh, folder_id: folder, account_email: jwtEmail(data.id_token) || cfg.account_email || null, granted_scope: String(data.scope || '').slice(0, 1000) || null, connected_at: new Date().toISOString() });
        return back('ok');
      }
      if (req.method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Chỉ hỗ trợ POST.');
      if (origin && !allowed.includes(origin)) throw new HttpError(403, 'ORIGIN_DENIED', 'Nguồn truy cập không được hỗ trợ.');

      const token = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) {
        // Chỉ action=commit không cần đăng nhập: quyền nằm trong phiếu đã ký
        if (Number(req.headers.get('content-length') || 0) <= 64 * 1024) {
          const b = await req.json().catch(() => null);
          if (b?.action === 'commit') return reply({ results: await commitUploads(b.items) });
        }
        throw new HttpError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập lại.');
      }
      if (Number(req.headers.get('content-length') || 0) > 16 * 1024) throw new HttpError(413, 'BODY_TOO_LARGE', 'Dữ liệu gửi lên quá lớn.');
      const { data: auth, error: authError } = await service.auth.getUser(token);
      if (authError || !uuid(auth?.user?.id)) throw new HttpError(401, 'UNAUTHENTICATED', 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
      const actor = auth.user.id;
      const { data: profile, error: profileError } = await service.from('user_profiles').select('role,status').eq('id', actor).maybeSingle();
      if (profileError || profile?.status !== 'active') throw new HttpError(403, 'ACCESS_DENIED', 'Tài khoản chưa được cấp quyền hoặc đã bị khóa.');
      const isAdmin = profile.role === 'admin';
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object') throw new HttpError(400, 'INVALID_INPUT', 'Dữ liệu gửi lên không hợp lệ.');
      const action = String(body.action || '');
      const needAdmin = () => { if (!isAdmin) throw new HttpError(403, 'ADMIN_ONLY', 'Chỉ quản trị viên được thiết lập kết nối Google Drive.'); };
      const cfg = await readConfig();

      if (action === 'status') {
        const connected = Boolean(cfg?.refresh_token && cfg?.folder_id);
        return reply({ configured: Boolean(cfg?.client_id && cfg?.client_secret), connected, admin: isAdmin, redirectUri, sheets: connected && String(cfg?.granted_scope || '').includes('/auth/spreadsheets'),
          ...(connected ? { folderUrl: 'https://drive.google.com/drive/folders/' + cfg.folder_id, email: isAdmin ? (cfg.account_email || '') : undefined } : {}),
          ...(isAdmin && cfg?.client_id ? { clientId: cfg.client_id } : {}) });
      }

      if (action === 'save-config') {
        needAdmin();
        const clientId = String(body.clientId || '').trim(), clientSecret = String(body.clientSecret || '').trim();
        if (!ID_RE.test(clientId)) throw new HttpError(400, 'INVALID_INPUT', 'Client ID không đúng dạng (…apps.googleusercontent.com).');
        if (clientSecret.length < 8 || clientSecret.length > 200 || /\s/.test(clientSecret)) throw new HttpError(400, 'INVALID_INPUT', 'Client secret không hợp lệ.');
        const same = cfg?.client_id === clientId;
        // Đổi client khác thì kết nối cũ không còn dùng được.
        await writeConfig({ client_id: clientId, client_secret: clientSecret, updated_by: actor, ...(same ? {} : { refresh_token: null, folder_id: null, account_email: null, connected_at: null }), pending_state: null, pending_state_at: null });
        tokenCache = null;
        return reply({ ok: true, redirectUri });
      }

      if (action === 'auth-url') {
        needAdmin();
        if (!cfg?.client_id || !cfg?.client_secret) throw new HttpError(409, 'NOT_CONFIGURED', 'Hãy nhập Client ID và Client secret trước.');
        const state = randomState();
        await writeConfig({ pending_state: state, pending_state_at: new Date().toISOString(), updated_by: actor });
        const q = new URLSearchParams({ client_id: cfg.client_id, redirect_uri: redirectUri, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'false', state });
        return reply({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + q });
      }

      if (action === 'disconnect') {
        needAdmin();
        if (cfg?.refresh_token) await google('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: cfg.refresh_token }) }, 'thu hồi').then(r => r.arrayBuffer?.()).catch(() => null);
        await writeConfig({ refresh_token: null, folder_id: null, account_email: null, granted_scope: null, connected_at: null, pending_state: null, pending_state_at: null });
        tokenCache = null;
        return reply({ ok: true });
      }

      if (action === 'session') {
        if (!cfg?.refresh_token || !cfg?.folder_id) throw new HttpError(409, 'DRIVE_NOT_CONNECTED', 'Quản trị viên chưa kết nối Google Drive.');
        const size = Number(body.size), mime = String(body.mime || '').split(';')[0].trim().toLowerCase();
        if (!Number.isInteger(size) || size < 1 || size > MAX_SIZE) throw new HttpError(400, 'INVALID_INPUT', 'Kích thước tệp không hợp lệ.');
        if (!/^((video|image)\/[a-z0-9.+-]{1,40}|application\/pdf)$/.test(mime)) throw new HttpError(400, 'INVALID_INPUT', 'Chỉ nhận video, ảnh hoặc PDF.');
        const name = cleanName(body.name, mime.startsWith('video/') ? 'video.mp4' : mime === 'application/pdf' ? 'tai-lieu.pdf' : 'anh.jpg');
        // Tải lên cho một hồ sơ TPAX: lưu vào Dữ liệu TPAX/<số hồ sơ>/<Giấy tờ | Ảnh tổn thất>.
        let targetFolder = cfg.folder_id, claim = '', cat = '';
        if (body.claim != null && body.claim !== '') {
          claim = String(body.claim).trim(); cat = String(body.category || '');
          if (!CLAIM_RE.test(claim) || !CLAIM_CATS[cat]) throw new HttpError(400, 'INVALID_INPUT', 'Hồ sơ hoặc loại tài liệu không hợp lệ.');
          if (/svg/.test(mime)) throw new HttpError(400, 'INVALID_INPUT', 'Không nhận ảnh SVG.');
          const { data: exists, error: existsError } = await service.from('tpax_claims').select('so_hs').eq('so_hs', claim).maybeSingle();
          if (existsError) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không kiểm tra được hồ sơ. Hãy thử lại sau.');
          if (!exists) throw new HttpError(404, 'CLAIM_NOT_FOUND', 'Không tìm thấy hồ sơ này.');
          targetFolder = await claimFolder(cfg, claim, cat);
        }
        const start = async (folderId) => {
          const at = await accessToken(cfg);
          const headers = { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) };
          // Origin của trình duyệt phải gắn vào lúc mở phiên thì Google mới cho phép trình duyệt PUT từng khúc (CORS).
          if (origin && allowed.includes(origin)) headers.Origin = origin;
          return google('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,size', { method: 'POST', headers,
            body: JSON.stringify({ name, parents: [folderId], description: 'Tải lên từ app TASCO DLK bởi ' + String(auth.user.email || actor).slice(0, 120) }) }, 'mở phiên upload');
        };
        let res = await start(targetFolder);
        if (res.status === 404 && claim) { // thư mục hồ sơ đang nhớ đã bị xoá trên Drive -> tìm / tạo lại một lần
          await res.arrayBuffer().catch(() => null);
          forgetClaimFolder(claim, cat);
          targetFolder = await claimFolder(cfg, claim, cat);
          res = await start(targetFolder);
        }
        if (res.status === 404 && targetFolder === cfg.folder_id) { // thư mục đích bị xoá -> tạo lại một lần
          await res.arrayBuffer().catch(() => null);
          const folder = await createFolder(await accessToken(cfg));
          await writeConfig({ folder_id: folder }); cfg.folder_id = folder;
          res = await start(folder);
        }
        if (res.status === 401) { tokenCache = null; await res.arrayBuffer().catch(() => null); throw new HttpError(409, 'DRIVE_RECONNECT', 'Kết nối Google Drive đã hết hiệu lực. Quản trị viên hãy kết nối lại.'); }
        const uploadUrl = res.headers.get('location');
        if (!res.ok || !uploadUrl) {
          const text = await res.text().catch(() => '');
          // Gửi quá dồn: báo riêng để app tự chờ rồi thử lại, không báo nhầm thành Drive đầy
          if (rateLimited(res.status, text)) throw busyError(res.status);
          const quota = /storageQuotaExceeded|quota/i.test(text);
          throw new HttpError(quota ? 507 : 502, quota ? 'DRIVE_FULL' : 'GOOGLE_ERROR', quota ? 'Drive của quản trị viên đã đầy dung lượng.' : 'Google chưa mở được phiên tải lên (mã ' + res.status + ').', { googleStatus: res.status });
        }
        await res.arrayBuffer().catch(() => null);
        // Danh sách ảnh TPAX trong app chỉ mở cho quản trị viên, nên phiếu ghi thẳng cũng chỉ cấp cho quản trị viên
        const ticket = claim && isAdmin ? await makeTicket(serviceKey, { c: claim, k: cat, n: name, m: mime, s: size, u: actor, e: String(auth.user.email || '').slice(0, 200), f: targetFolder }) : undefined;
        return reply({ uploadUrl, name, ticket, folderUrl: 'https://drive.google.com/drive/folders/' + targetFolder });
      }

      // Đọc lại một tệp đã đăng ký trong tpax_claim_files (người xem không phải chủ Drive nên không mở được liên kết Drive).
      // b236: action=thumb trả ảnh thu nhỏ (vài chục KB) thay vì ảnh gốc 1-2 MB. Drive chưa tạo kịp thì báo NO_THUMB để app tự thu nhỏ.
      if (action === 'download' || action === 'thumb') {
        if (!cfg?.refresh_token) throw new HttpError(409, 'DRIVE_NOT_CONNECTED', 'Quản trị viên chưa kết nối Google Drive.');
        const fileId = String(body.fileId || '');
        if (!FILE_ID_RE.test(fileId)) throw new HttpError(400, 'INVALID_INPUT', 'Mã tệp không hợp lệ.');
        const { data: row, error: rowError } = await service.from('tpax_claim_files').select('mime,size,name').eq('drive_file_id', fileId).maybeSingle();
        if (rowError) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không đọc được thông tin tệp.');
        if (!row) throw new HttpError(404, 'FILE_NOT_FOUND', 'Không tìm thấy tệp.');
        if (Number(row.size) > MAX_DOWNLOAD) throw new HttpError(413, 'FILE_TOO_LARGE', 'Tệp quá lớn để xem trong app, hãy mở trên Drive.');
        const at = await accessToken(cfg);
        if (action === 'thumb') {
          const px = Math.min(1600, Math.max(120, Math.round(Number(body.size)) || 360));
          const noThumb = () => new HttpError(404, 'NO_THUMB', 'Drive chưa có ảnh thu nhỏ của tệp này.');
          const mr = await google('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=thumbnailLink', { headers: { Authorization: 'Bearer ' + at } }, 'đọc ảnh thu nhỏ');
          const link = mr.ok ? String((await mr.json().catch(() => ({}))).thumbnailLink || '') : '';
          if (!mr.ok && rateLimited(mr.status, await mr.text().catch(() => ''))) throw busyError(mr.status);
          let u; try { u = new URL(link.replace(/=s\d+[^=]*$/, '') + '=s' + px); } catch (_) { throw noThumb(); }
          if (u.protocol !== 'https:' || !/(^|\.)googleusercontent\.com$/.test(u.hostname)) throw noThumb(); // chỉ gửi mã truy cập cho máy chủ ảnh của Google
          const tr = await google(u.href, { headers: { Authorization: 'Bearer ' + at }, redirect: 'manual' }, 'tải ảnh thu nhỏ');
          const type = String(tr.headers.get('content-type') || '').split(';')[0];
          if (!tr.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) { await tr.arrayBuffer?.().catch(() => null); if (tr.status === 429) throw busyError(429); throw noThumb(); }
          return new Response(tr.body, { status: 200, headers: { ...cors, 'Content-Type': type, 'Content-Security-Policy': 'sandbox; default-src \'none\'', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
        }
        const gr = await google('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media', { headers: { Authorization: 'Bearer ' + at }, signal: AbortSignal.timeout(60000) }, 'tải tệp');
        if (!gr.ok) { await gr.arrayBuffer?.().catch(() => null); throw new HttpError(gr.status === 404 ? 404 : 502, 'GOOGLE_ERROR', 'Không đọc được tệp trên Drive (mã ' + gr.status + ').', { googleStatus: gr.status }); }
        return new Response(gr.body, { status: 200, headers: { ...cors, 'Content-Type': row.mime, 'Content-Security-Policy': 'sandbox; default-src \'none\'', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
      }

      // Xóa tệp của hồ sơ: chuyển vào thùng rác Drive (khôi phục được 30 ngày) rồi xóa dòng danh sách. Admin xóa mọi tệp; người tải chỉ xóa tệp của mình khi chưa đưa vào TPAX.
      if (action === 'delete-file') {
        const fileId = String(body.fileId || '');
        if (!FILE_ID_RE.test(fileId)) throw new HttpError(400, 'INVALID_INPUT', 'Mã tệp không hợp lệ.');
        const { data: row, error: rowError } = await service.from('tpax_claim_files').select('id,uploaded_by,tpax_status').eq('drive_file_id', fileId).maybeSingle();
        if (rowError) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không đọc được thông tin tệp.');
        if (!row) throw new HttpError(404, 'FILE_NOT_FOUND', 'Không tìm thấy tệp.');
        if (!isAdmin && !(row.uploaded_by === actor && row.tpax_status === 'pending')) throw new HttpError(403, 'ACCESS_DENIED', 'Bạn chỉ xóa được tệp do mình tải lên và chưa đưa vào TPAX.');
        if (cfg?.refresh_token) {
          const at = await accessToken(cfg);
          const gr = await google('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=id', { method: 'PATCH', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }, 'xóa tệp');
          await gr.arrayBuffer?.().catch(() => null);
          if (!gr.ok && gr.status !== 404) throw new HttpError(502, 'GOOGLE_ERROR', 'Không xóa được tệp trên Drive (mã ' + gr.status + '). Tệp vẫn được giữ.', { googleStatus: gr.status });
        }
        const del = await service.from('tpax_claim_files').delete().eq('id', row.id);
        if (del.error) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Đã xóa trên Drive nhưng chưa xóa được khỏi danh sách. Hãy thử lại.');
        return reply({ ok: true });
      }

      throw new HttpError(400, 'INVALID_INPUT', 'Yêu cầu không hợp lệ.');
    } catch (error) {
      if (req.method === 'GET') return back(error instanceof HttpError && error.code === 'GOOGLE_UNAVAILABLE' ? 'network' : 'error');
      if (error instanceof HttpError) return reply({ error: error.message, code: error.code, ...(error.googleStatus ? { googleStatus: error.googleStatus } : {}) }, error.status);
      return reply({ error: 'Backend chưa xử lý được yêu cầu. Hãy thử lại sau.', code: 'INTERNAL_ERROR' }, 500);
    }
  };
}
