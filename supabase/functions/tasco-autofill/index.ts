import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { createHandler } from './handler.mjs';

Deno.serve(createHandler({
  createClient,
  env: (name: string) => Deno.env.get(name),
  // Chạy tiếp sau khi đã trả lời app: app chỉ nhận mã yêu cầu rồi tự theo dõi bảng tpax_autofill.
  waitUntil: (p: Promise<unknown>) => { try { (globalThis as any).EdgeRuntime.waitUntil(p); } catch (_) { /* không có EdgeRuntime: chạy nền thường */ } },
}));
