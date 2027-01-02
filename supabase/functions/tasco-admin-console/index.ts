// Edge Function: Quản trị hệ thống trong app (chỉ admin).
//   action "health"          -> sức khoẻ hệ thống + trạng thái Cloudinary
//   action "cloudinary_set"  -> lưu cloud name / API key / API secret vào bảng tasco_admin_config (chỉ service_role truy cập)
// API Secret chỉ đi từ app lên máy chủ; KHÔNG bao giờ trả về app. Vai trò admin được kiểm tra ở máy chủ (user_profiles.role).
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
const fail = (status: number, message: string) => json({ error: true, message }, status);

type Cfg = { cloud_name: string; api_key: string; api_secret: string };
async function readCloudinaryCfg(): Promise<{ cfg: Partial<Cfg>; source: "app" | "secret" | "none" }> {
  const { data } = await admin.from("tasco_admin_config").select("v").eq("k", "cloudinary").maybeSingle();
  const v = (data?.v || {}) as Partial<Cfg>;
  if (v.cloud_name && v.api_key && v.api_secret) return { cfg: v, source: "app" };
  const env = {
    cloud_name: (Deno.env.get("CLOUDINARY_CLOUD_NAME") || "").trim(),
    api_key: (Deno.env.get("CLOUDINARY_API_KEY") || "").trim(),
    api_secret: (Deno.env.get("CLOUDINARY_API_SECRET") || "").trim(),
  };
  if (env.cloud_name && env.api_key && env.api_secret) return { cfg: env, source: "secret" };
  return { cfg: { cloud_name: v.cloud_name || env.cloud_name }, source: "none" };
}

async function cloudinaryUsage(c: Cfg) {
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloud_name)}/usage`, {
      headers: { Authorization: "Basic " + btoa(`${c.api_key}:${c.api_secret}`) },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 401 || res.status === 403) return { ok: false, reason: "bad_credentials" as const };
    if (!res.ok) return { ok: false, reason: "upstream" as const };
    const u = await res.json().catch(() => null) as Record<string, any> | null;
    if (!u) return { ok: false, reason: "upstream" as const };
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
    const credits = num(u.credits?.limit);
    return {
      ok: true as const,
      used: num(u.storage?.usage),
      limit: num(u.storage?.limit) ?? (credits ? Math.round(credits * 1e9) : null),
    };
  } catch (_) {
    return { ok: false, reason: "network" as const };
  }
}

const mask = (s: string) => (s ? "••••••" + s.slice(-4) : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return fail(405, "Sai phương thức.");

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return fail(401, "Chưa đăng nhập.");
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth?.user) return fail(401, "Hết phiên đăng nhập.");
  const { data: prof } = await admin.from("user_profiles").select("role").eq("id", auth.user.id).maybeSingle();
  if (String(prof?.role || "").toLowerCase() !== "admin") return fail(403, "Chỉ dành cho quản trị viên.");

  let body: Record<string, any> = {};
  try { body = await req.json(); } catch (_) { /* rỗng */ }

  if (body.action === "health") {
    const { data: h, error } = await admin.rpc("tasco_admin_health");
    if (error) return fail(500, "Không đọc được số liệu hệ thống.");
    const { data: conn } = await admin.from("tasco_personal_storage_connections")
      .select("cloud_name").eq("owner_id", auth.user.id).maybeSingle();
    const { cfg, source } = await readCloudinaryCfg();
    const full = !!(cfg.cloud_name && cfg.api_key && cfg.api_secret);
    const userCloud = String(conn?.cloud_name || "");
    const match = full && userCloud ? userCloud.toLowerCase() === String(cfg.cloud_name).toLowerCase() : null;
    let used: number | null = null, limit: number | null = null, usageOk: boolean | null = null;
    if (full && match !== false) {
      const u = await cloudinaryUsage(cfg as Cfg);
      usageOk = u.ok;
      if (u.ok) { used = u.used; limit = u.limit; }
    }
    return json({
      ...h,
      cloudinary: {
        configured: full, source, user_cloud: userCloud, cloud_name: cfg.cloud_name || "",
        api_key_masked: mask(String(cfg.api_key || "")), secret_set: !!cfg.api_secret,
        match, usage_ok: usageOk, used_bytes: used, limit_bytes: limit,
      },
    });
  }

  if (body.action === "cloudinary_set") {
    const { data: cur } = await admin.from("tasco_admin_config").select("v").eq("k", "cloudinary").maybeSingle();
    const old = (cur?.v || {}) as Partial<Cfg>;
    const cloud = String(body.cloud_name || "").trim();
    const key = String(body.api_key || "").trim() || String(old.api_key || "");
    const secret = String(body.api_secret || "").trim() || String(old.api_secret || "");
    if (!/^[A-Za-z0-9_-]{2,64}$/.test(cloud)) return fail(400, "Cloud name không hợp lệ.");
    if (!/^\d{6,20}$/.test(key)) return fail(400, "API Key phải là dãy số (6–20 ký tự). Nếu chưa đặt lần nào thì cần nhập.");
    if (!/^\S{10,80}$/.test(secret)) return fail(400, "API Secret không hợp lệ hoặc chưa nhập.");
    // Thử khoá với Cloudinary trước khi lưu: sai thì không ghi đè cấu hình đang chạy.
    const test = await cloudinaryUsage({ cloud_name: cloud, api_key: key, api_secret: secret });
    if (!test.ok) {
      return fail(400, test.reason === "bad_credentials"
        ? "Cloudinary không chấp nhận bộ khoá này (sai Cloud name, API Key hoặc API Secret)."
        : "Chưa kết nối được Cloudinary để kiểm tra khoá, thử lại sau.");
    }
    const { error } = await admin.from("tasco_admin_config").upsert({
      k: "cloudinary", v: { cloud_name: cloud, api_key: key, api_secret: secret },
      updated_at: new Date().toISOString(), updated_by: auth.user.id,
    });
    if (error) return fail(500, "Không lưu được cấu hình.");
    return json({ ok: true });
  }

  return fail(400, "Yêu cầu không hợp lệ.");
});
