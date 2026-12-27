// Edge Function: xoá hẳn ảnh Cloud (file Cloudinary + dòng dữ liệu) của người đang đăng nhập.
//   Secrets: PERSONAL_CLOUDINARY_* (nếu thư viện dùng tài khoản riêng) hoặc CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET (dùng chung với tasco-cloudinary-usage)
import { createClient } from "npm:@supabase/supabase-js@2";
import { deletePhotos } from "./core.mjs";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const authorization = req.headers.get("authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (!token || authError || !auth?.user) return json({ error: "unauthorized" }, 401);
  const owner = auth.user.id;
  const user = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false },
  });
  const allowed = await user.rpc("tasco_cloud_allowed");
  if (allowed.error || allowed.data !== true) return json({ error: "forbidden" }, 403);

  // Ưu tiên bộ khoá riêng của thư viện ảnh (PERSONAL_CLOUDINARY_*), chưa đặt đủ thì dùng bộ chung CLOUDINARY_*
  const account = (prefix: string) => ["CLOUD_NAME", "API_KEY", "API_SECRET"].map((k) => (Deno.env.get(prefix + k) || "").trim());
  const own = account("PERSONAL_CLOUDINARY_");
  const [cloud, key, secret] = own.every(Boolean) ? own : account("CLOUDINARY_");
  if (!cloud || !key || !secret) return json({ error: "not_configured" }, 503);

  const body = await req.json().catch(() => null) as { ids?: unknown } | null;
  try {
    return json(await deletePhotos(body?.ids, cloud, {
      rows: async (ids: string[]) => {
        const r = await admin.from("tasco_personal_photos").select("id,cloud_name,public_id,secure_url").eq("owner_id", owner).in("id", ids);
        if (r.error) throw r.error;
        return r.data;
      },
      shared: async (publicIds: string[], ids: string[]) => {
        const r = await admin.from("tasco_personal_photos").select("id,public_id").in("public_id", publicIds);
        if (r.error) throw r.error;
        return r.data.filter((x) => !ids.includes(x.id)).map((x) => x.public_id);
      },
      destroy: async (kind: string, publicIds: string[]) => {
        const query = new URLSearchParams({ invalidate: "true" });
        publicIds.forEach((id) => query.append("public_ids[]", id));
        const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/resources/${kind}/upload?${query}`, {
          method: "DELETE", headers: { Authorization: "Basic " + btoa(`${key}:${secret}`) }, signal: AbortSignal.timeout(30000),
        });
        if (res.status === 401 || res.status === 403) throw new Error("Khoá Cloudinary trên máy chủ không đúng.");
        if (res.status === 420 || res.status === 429) throw new Error("Cloudinary đang giới hạn lượt xoá, thử lại sau 1 giờ.");
        if (!res.ok) throw new Error("Cloudinary chưa xoá được ảnh (mã " + res.status + ").");
        return ((await res.json()) as { deleted?: Record<string, string> }).deleted || {};
      },
      remove: async (ids: string[]) => {
        const r = await user.rpc("tasco_delete_personal_photos", { p_photo_ids: ids });
        if (r.error) throw r.error;
        return { deleted: [...new Set([...r.data.deleted, ...r.data.absent])], denied: r.data.denied };
      },
    }));
  } catch (e) {
    return json({ error: (e as { status?: number }).status === 400 ? "ids" : "failed" }, (e as { status?: number }).status || 500);
  }
});
