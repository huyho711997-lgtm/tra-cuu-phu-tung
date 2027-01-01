// b466: video hồ sơ TPAX lưu tạm trên Cloudinary (type=authenticated), quá 1 ngày thì xoá. Chỉ quản trị viên.
//  video-sign {so,bt} chữ ký tải lên | video-urls {paths} đường dẫn xem | video-prune {} xoá video quá hạn
const SO = /^TPAX\/[A-Z0-9-]+\/\d{4}\/\d+$/;
const PATH = /^cld:([A-Za-z0-9_-]{1,60}):([a-f0-9]{24})$/;
const TTL = 24 * 3600 * 1000;
const sha1 = async s => new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)));
const hex = u => [...u].map(x => x.toString(16).padStart(2, '0')).join('');
export const signParams = async (params, secret) => hex(await sha1(Object.keys(params).sort().map(k => k + '=' + params[k]).join('&') + secret));
export async function signedUrl(a, publicId) {
  const path = publicId + '.mp4';
  const sig = btoa(String.fromCharCode(...await sha1(path + a.secret))).replace(/\//g, '_').replace(/\+/g, '-').slice(0, 8);
  return 'https://res.cloudinary.com/' + a.cloud + '/video/authenticated/s--' + sig + '--/' + path;
}
export function createHandler({ createClient, env, fetchImpl = globalThis.fetch, now = () => Date.now() }) {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  return async req => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      if (req.method !== 'POST') return reply({ error: 'Chỉ hỗ trợ POST.' }, 405);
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
      if (profile?.status !== 'active' || profile?.role !== 'admin') return reply({ error: 'Video hồ sơ chỉ dành cho quản trị viên.' }, 403);

      const body = await req.json().catch(() => null);
      if (body?.action === 'video-sign') {
        const so = String(body.so || ''), bt = String(body.bt || '');
        if (!SO.test(so) || !/^\d{1,20}$/.test(bt)) return reply({ error: 'Video không hợp lệ.' }, 400);
        const a = accounts[0], name = hex(await sha1(so + '|' + bt)).slice(0, 24);
        const p = { overwrite: 'true', public_id: 'tpax-video/' + name, timestamp: Math.floor(now() / 1000), type: 'authenticated' };
        return reply({ uploadUrl: 'https://api.cloudinary.com/v1_1/' + a.cloud + '/video/upload', path: 'cld:' + a.cloud + ':' + name, fields: { ...p, api_key: a.key, signature: await signParams(p, a.secret) } });
      }
      if (body?.action === 'video-urls') {
        const paths = body.paths;
        if (!Array.isArray(paths) || !paths.length || paths.length > 50 || !paths.every(p => typeof p === 'string' && PATH.test(p))) return reply({ error: 'Danh sách video không hợp lệ.' }, 400);
        const urls = {};
        for (const p of paths) {
          const [, cloud, name] = PATH.exec(p), a = accounts.find(x => x.cloud === cloud);
          if (a) urls[p] = await signedUrl(a, 'tpax-video/' + name);
        }
        return reply({ urls });
      }
      if (body?.action === 'video-prune') {
        let deleted = 0;
        for (const a of accounts) {
          const base = 'https://api.cloudinary.com/v1_1/' + a.cloud + '/resources/video/authenticated';
          const headers = { Authorization: 'Basic ' + btoa(a.key + ':' + a.secret) };
          const res = await fetchImpl(base + '?prefix=tpax-video%2F&max_results=100', { headers, signal: AbortSignal.timeout(20000) });
          if (!res.ok) continue;
          const old = ((await res.json()).resources || []).filter(r => String(r.public_id).startsWith('tpax-video/') && now() - Date.parse(r.created_at) > TTL);
          if (!old.length) continue;
          const del = await fetchImpl(base + '?invalidate=true&' + old.map(r => 'public_ids[]=' + encodeURIComponent(r.public_id)).join('&'), { method: 'DELETE', headers, signal: AbortSignal.timeout(20000) });
          if (del.ok) deleted += old.length;
        }
        return reply({ deleted });
      }
      return reply({ error: 'Yêu cầu không được hỗ trợ.' }, 400);
    } catch (_) {
      return reply({ error: 'Máy chủ gặp lỗi. Hãy thử lại.' }, 500);
    }
  };
}
