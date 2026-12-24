// Kho ảnh hồ sơ TPAX trên Cloudinary (b130).
// Mở hồ sơ trên app -> lệnh tpax_jobs kind=photos_cloud -> extension trên máy trung gian lấy ảnh gốc từ TPAX
// và tải thẳng lên Cloudinary bằng chữ ký do hàm này cấp -> app hiện ảnh bằng đường dẫn có chữ ký.
// Ảnh có CCCD/GPLX nên để riêng tư (type=authenticated): không có chữ ký thì không xem được, kể cả khi biết đường dẫn.
// Mỗi hồ sơ một bộ ảnh (tpax_cloud_sets) giữ 1 NGÀY rồi tự xoá trên Cloudinary (người dùng chọn 21/12/2026).
//  POST action=sign-upload (admin) {so, bts:[số bt]}  chữ ký tải lên cho từng ảnh (hiệu lực ~1 giờ).
//  POST action=urls        (admin) {so}               đường dẫn ảnh lưới (≤480px) + ảnh xem (bản lưu ≤2000px).
//  POST action=cleanup     (admin)                    xoá các bộ hết hạn.
// Lời gọi nào cũng dọn nền tối đa 3 bộ hết hạn. Khoá Cloudinary chỉ nằm ở Supabase Secrets.
// b206: ảnh hồ sơ tạm dùng tài khoản Cloudinary RIÊNG (TPAX_CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET), tách khỏi thư viện ảnh cá nhân
// (CLOUDINARY_*). Chưa đặt đủ ba khoá riêng thì vẫn dùng tài khoản chung. Mỗi bộ ảnh nhớ cloud_name của mình nên bộ cũ vẫn xem và
// xoá được ở tài khoản cũ cho đến khi hết hạn.
export const TTL_MS = 24 * 3600 * 1000;
export const UPLOAD_T = 'c_limit,h_2600,w_2600,q_90';   // Cloudinary thu ảnh gốc về ≤2600px, chất lượng cao khi nhận, chỉ lưu một bản
export const GRID_T = 'c_limit,h_480,w_480,q_auto';     // ảnh lưới trong app
const SO_RE = /^[A-Za-z0-9][A-Za-z0-9/_.-]{5,59}$/;
const TOKEN_RE = /^[a-f0-9]{24}$/;
const MAX_BTS = 400;
const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

class HttpError extends Error {
  constructor(status, code, message) { super(message); Object.assign(this, { status, code }); }
}

/* ---------- Ký (thuần, được kiểm thử với vector của SDK Cloudinary) ---------- */
const enc = new TextEncoder();
async function sha1(s) { return new Uint8Array(await crypto.subtle.digest('SHA-1', enc.encode(s))); }
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const b64url = b => btoa(String.fromCharCode(...b)).replace(/\//g, '_').replace(/\+/g, '-');
export const publicIdOf = (token, bt) => 'tpax/' + token + '/' + bt;
export const okPublicId = (pid, token) => typeof pid === 'string' && /^tpax\/[a-f0-9]{24}\/\d{1,15}$/.test(pid) && (!token || pid.startsWith('tpax/' + token + '/'));
/* Chữ ký tham số upload: sắp xếp theo tên, nối k=v bằng &, thêm secret, SHA-1 hex. */
export async function signParams(params, secret) {
  const s = Object.keys(params).filter(k => params[k] !== undefined && params[k] !== null && params[k] !== '').sort().map(k => k + '=' + params[k]).join('&');
  return hex(await sha1(s + secret));
}
/* Đường dẫn ảnh riêng tư: s--<8 ký tự đầu base64url(SHA-1("<biến đổi>/<public_id>.jpg" + secret))>-- */
export async function signedUrl({ cloud, secret, publicId, t = '' }) {
  const path = (t ? t + '/' : '') + publicId + '.jpg';
  const sig = b64url(await sha1(path + secret)).slice(0, 8);
  return 'https://res.cloudinary.com/' + encodeURIComponent(cloud) + '/image/authenticated/s--' + sig + '--/' + path;
}
/* Các tài khoản đã cấu hình; [0] là tài khoản nhận bộ ảnh mới. */
export function accountsOf(env) {
  const get = p => { const [cloud, key, secret] = ['CLOUD_NAME', 'API_KEY', 'API_SECRET'].map(k => (env(p + k) || '').trim()); return cloud && key && secret ? { cloud, key, secret } : null; };
  const own = get('TPAX_CLOUDINARY_'), shared = get('CLOUDINARY_');
  return { current: own || shared, shared, list: [own, shared].filter(Boolean) };
}
export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(12)));

export function createHandler({ createClient, env, fetchImpl = globalThis.fetch, background = p => p, now = () => Date.now() }) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  return async req => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Chỉ hỗ trợ POST.');
      const supaUrl = env('SUPABASE_URL'), serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
      const acc = accountsOf(env);
      /* Bộ tạo trước b206 không ghi cloud_name: nằm ở tài khoản chung. Không còn khoá của tài khoản đó thì trả null. */
      const accountOf = s => s.cloud_name ? acc.list.find(a => a.cloud.toLowerCase() === String(s.cloud_name).toLowerCase()) || null : acc.shared;
      if (!supaUrl || !serviceKey) throw new HttpError(503, 'NOT_CONFIGURED', 'Máy chủ chưa cấu hình.');
      if (!acc.current) throw new HttpError(503, 'CLOUDINARY_NOT_CONFIGURED', 'Chưa cấu hình khoá Cloudinary trên máy chủ.');
      const token = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) throw new HttpError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập lại.');
      if (Number(req.headers.get('content-length') || 0) > 16 * 1024) throw new HttpError(413, 'BODY_TOO_LARGE', 'Dữ liệu gửi lên quá lớn.');
      const service = createClient(supaUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: auth, error: authError } = await service.auth.getUser(token);
      if (authError || !uuid(auth?.user?.id)) throw new HttpError(401, 'UNAUTHENTICATED', 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
      const { data: profile, error: pe } = await service.from('user_profiles').select('role,status').eq('id', auth.user.id).maybeSingle();
      if (pe || profile?.status !== 'active' || profile?.role !== 'admin') throw new HttpError(403, 'ADMIN_ONLY', 'Ảnh hồ sơ TPAX chỉ dành cho quản trị viên.');
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object') throw new HttpError(400, 'INVALID_INPUT', 'Dữ liệu gửi lên không hợp lệ.');
      const action = String(body.action || '');
      const nowIso = () => new Date(now()).toISOString();

      /* Xoá trên Cloudinary rồi mới xoá dòng; lỗi thì giữ dòng để lần sau xoá lại. */
      const cleanup = async (limit = 3) => {
        const { data: sets } = await service.from('tpax_cloud_sets').select('token,cloud_name').lt('expires_at', nowIso()).order('expires_at', { ascending: true }).limit(50);
        let removed = 0;
        for (const s of (sets || []).filter(x => TOKEN_RE.test(x.token) && accountOf(x)).slice(0, limit)) {
          const { cloud, key, secret } = accountOf(s);
          const auth64 = 'Basic ' + btoa(key + ':' + secret);
          let res;
          try { res = await fetchImpl('https://api.cloudinary.com/v1_1/' + encodeURIComponent(cloud) + '/resources/image/authenticated?prefix=' + encodeURIComponent('tpax/' + s.token + '/'), { method: 'DELETE', headers: { Authorization: auth64 }, signal: AbortSignal.timeout(20000) }); }
          catch (_) { break; }
          const j = await res.json().catch(() => ({}));
          if (!res.ok || j.partial) continue;   // còn ảnh (quá 1000) hoặc lỗi: để lần sau
          try { await fetchImpl('https://api.cloudinary.com/v1_1/' + encodeURIComponent(cloud) + '/folders/tpax/' + s.token, { method: 'DELETE', headers: { Authorization: auth64 }, signal: AbortSignal.timeout(10000) }); } catch (_) {}
          const { error } = await service.from('tpax_cloud_sets').delete().eq('token', s.token);
          if (!error) removed++;
        }
        return removed;
      };
      const activeSet = async so => {
        const { data, error } = await service.from('tpax_cloud_sets').select('token,created_at,expires_at,cloud_name').eq('so_hs', so).gt('expires_at', nowIso()).order('created_at', { ascending: false }).limit(5);
        if (error) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không đọc được danh sách ảnh. Hãy thử lại.');
        return (data || []).find(accountOf) || null;
      };
      const soOf = () => { const so = String(body.so || ''); if (!SO_RE.test(so)) throw new HttpError(400, 'INVALID_INPUT', 'Số hồ sơ không hợp lệ.'); return so; };

      if (action === 'cleanup') return reply({ removed: await cleanup(10) });
      await background(cleanup(3).catch(() => 0));

      if (action === 'sign-upload') {
        const so = soOf();
        const bts = Array.isArray(body.bts) ? [...new Set(body.bts.map(Number))] : [];
        if (!bts.length || bts.length > MAX_BTS || !bts.every(b => Number.isSafeInteger(b) && b > 0)) throw new HttpError(400, 'INVALID_INPUT', 'Danh sách ảnh không hợp lệ.');
        let set = await activeSet(so);
        if (!set) {
          const row = { token: newToken(), so_hs: so, created_at: nowIso(), expires_at: new Date(now() + TTL_MS).toISOString(), cloud_name: acc.current.cloud };
          const { error } = await service.from('tpax_cloud_sets').insert(row);
          if (error) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không tạo được bộ ảnh. Hãy thử lại.');
          set = row;
        }
        const { cloud, key, secret } = accountOf(set);
        const timestamp = Math.floor(now() / 1000);
        const items = [];
        for (const bt of bts) {
          const p = { overwrite: 'true', public_id: publicIdOf(set.token, bt), timestamp, transformation: UPLOAD_T, type: 'authenticated' };
          items.push({ bt, fields: { ...p, api_key: key, signature: await signParams(p, secret) } });
        }
        return reply({ uploadUrl: 'https://api.cloudinary.com/v1_1/' + encodeURIComponent(cloud) + '/image/upload', token: set.token, expiresAt: set.expires_at, items });
      }

      if (action === 'urls') {
        const so = soOf();
        const set = await activeSet(so);
        if (!set) return reply({ items: [], expiresAt: null });
        const { cloud, secret } = accountOf(set);
        const { data, error } = await service.from('tpax_cloud_photos').select('bt,public_id,width,height').eq('token', set.token);
        if (error) throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Không đọc được danh sách ảnh. Hãy thử lại.');
        const items = [];
        for (const r of data || []) {
          if (!okPublicId(r.public_id, set.token)) continue;   // chỉ ký đúng ảnh của bộ này
          items.push({ bt: Number(r.bt), w: r.width || null, h: r.height || null,
            grid: await signedUrl({ cloud, secret, publicId: r.public_id, t: GRID_T }),
            view: await signedUrl({ cloud, secret, publicId: r.public_id }) });
        }
        return reply({ items, token: set.token, expiresAt: set.expires_at });
      }
      throw new HttpError(400, 'UNKNOWN_ACTION', 'Yêu cầu không được hỗ trợ.');
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      return reply({ error: e instanceof HttpError ? e.message : 'Máy chủ gặp lỗi. Hãy thử lại.', code: e?.code || 'INTERNAL' }, status);
    }
  };
}
