import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { createHandler } from './handler.mjs';

Deno.serve(createHandler({
  createClient,
  env: (name: string) => Deno.env.get(name),
  // Dọn bộ ảnh hết hạn chạy nền, không bắt người dùng chờ.
  background: (p: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(p) : p,
}));
