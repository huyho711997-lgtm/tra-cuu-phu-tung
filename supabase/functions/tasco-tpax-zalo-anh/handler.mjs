// b465: ảnh gara gửi qua Zalo, lưu trên Cloudinary ở chế độ riêng tư (type=authenticated). Chỉ quản trị viên.
// Tin nhắn lưu 'cld:<cloud>:<yyyy-mm>/<hash>'. Khoá Cloudinary chỉ nằm ở Supabase Secrets.
//  zalo-sign {names}  chữ ký tải lên | zalo-urls {paths}  đường dẫn xem | zalo-delete {paths}  xoá ảnh
const NAME = /^\d{4}-\d{2}\/[a-f0-9]{24}$/;
const PATH = /^cld:([A-Za-z0-9_-]{1,60}):(\d{4}-\d{2}\/[a-f0-9]{24})$/;
const sha1 = async s => new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)));
export async function signParams(params, secret) {
  const s = Object.keys(params).sort().map(k => k + '=' + params[k]).join('&');
  return [...await sha1(s + secret)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function signedUrl(a, publicId) {
  const path = publicId + '.jpg';
  const sig = btoa(String.fromCharCode(...await sha1(path + a.secret))).replace(/\//g, '_').replace(/\+/g, '-').slice(0, 8);
  return 'https://res.cloudinary.com/' + a.cloud + '/image/authenticated/s--' + sig + '--/' + path;
}
export function createHandler({ createClient, env, fetchImpl = globalThis.fetch, now = () => Date.now() }) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  return async req => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (req.method !== 'POST') return reply({ error: 'Chỉ hỗ trợ POST.' }, 405);
      // Tài khoản Cloudinary của hồ sơ TPAX, chưa đặt thì dùng tài khoản chung
      const accounts = ['TPAX_CLOUDINARY_', 'CLOUDINARY_'].map(p => {
        const [cloud, key, secret] = ['CLOUD_NAME', 'API_KEY', 'API_SECRET'].map(k => (env(p + k) || '').trim());
        return cloud && key && secret ? { cloud, key, secret } : null;
      }).filter(Boolean);
      if (!accounts.length) return reply({ error: 'Chưa cấu hình khoá Cloudinary trên máy chủ.' }, 503);
      const token = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) return reply({ error: 'Vui lòng đăng nhập lại.' }, 401);
      const service = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: auth, error } = await service.auth.getUser(token);
      if (error || !auth?.user?.id) return reply({ error: 'Phiên đăng nhập hết hạn.' }, 401);
      const { data: profile } = await service.from('user_profiles').select('role,status').eq('id', auth.user.id).maybeSingle();
      if (profile?.status !== 'active' || profile?.role !== 'admin') return reply({ error: 'Ảnh Zalo chỉ dành cho quản trị viên.' }, 403);

      const body = await req.json().catch(() => null);
      const list = (v, max, re) => Array.isArray(v) && v.length && v.length <= max && v.every(x => typeof x === 'string' && re.test(x)) ? [...new Set(v)] : null;
      const invalid = () => reply({ error: 'Danh sách ảnh không hợp lệ.' }, 400);
      const parse = p => { const [, cloud, name] = PATH.exec(p); return { path: p, id: 'tpax-zalo/' + name, a: accounts.find(x => x.cloud === cloud) }; };

      if (body?.action === 'zalo-sign') {
        const names = list(body.names, 12, NAME);
        if (!names) return invalid();
        const a = accounts[0], timestamp = Math.floor(now() / 1000), items = [];
        for (const name of names) {
          const p = { overwrite: 'true', public_id: 'tpax-zalo/' + name, timestamp, type: 'authenticated' };
          items.push({ name, path: 'cld:' + a.cloud + ':' + name, fields: { ...p, api_key: a.key, signature: await signParams(p, a.secret) } });
        }
        return reply({ uploadUrl: 'https://api.cloudinary.com/v1_1/' + a.cloud + '/image/upload', items });
      }
      if (body?.action === 'zalo-urls') {
        const paths = list(body.paths, 200, PATH);
        if (!paths) return invalid();
        const urls = {};
        for (const z of paths.map(parse)) if (z.a) urls[z.path] = await signedUrl(z.a, z.id);
        return reply({ urls });
      }
      if (body?.action === 'zalo-delete') {
        const paths = list(body.paths, 100, PATH);
        if (!paths) return invalid();
        const all = paths.map(parse);
        let ok = all.every(z => z.a);
        for (const a of accounts) {
          const q = all.filter(z => z.a === a).map(z => 'public_ids[]=' + encodeURIComponent(z.id));
          if (!q.length) continue;
          const res = await fetchImpl('https://api.cloudinary.com/v1_1/' + a.cloud + '/resources/image/authenticated?invalidate=true&' + q.join('&'),
            { method: 'DELETE', headers: { Authorization: 'Basic ' + btoa(a.key + ':' + a.secret) }, signal: AbortSignal.timeout(20000) });
          if (!res.ok) ok = false;
        }
        return reply({ ok });
      }
      return reply({ error: 'Yêu cầu không được hỗ trợ.' }, 400);
    } catch (_) {
      return reply({ error: 'Máy chủ gặp lỗi. Hãy thử lại.' }, 500);
    }
  };
}
