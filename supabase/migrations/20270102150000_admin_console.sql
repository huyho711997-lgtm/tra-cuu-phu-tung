-- b477: trang Quản trị hệ thống. Bảng cấu hình chỉ máy chủ (service_role) đọc/ghi; app KHÔNG bao giờ đọc trực tiếp.
create table if not exists public.tasco_admin_config (
  k text primary key,
  v jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.tasco_admin_config enable row level security;
revoke all on public.tasco_admin_config from anon, authenticated;
-- không tạo policy nào: chỉ service_role (bỏ qua RLS) truy cập được

-- Số liệu sức khoẻ: chỉ service_role gọi được (Edge Function tasco-admin-console kiểm tra vai trò admin trước)
create or replace function public.tasco_admin_health()
returns jsonb
language sql
security definer
set search_path = public, pg_catalog
as $$
  select jsonb_build_object(
    'at', now(),
    'claims', jsonb_build_object(
      'total', (select count(*) from public.tpax_claims),
      'in_zone', (select count(*) from public.tpax_claims where in_zone)),
    'sync', (select jsonb_build_object('at', last_ok_at, 'run_at', last_run_at, 'err', coalesce(last_error, ''))
             from public.tpax_sync_status where key = 'claims'),
    'relay', (select jsonb_build_object('name', name, 'last_seen', last_seen, 'tpax_open', tpax_open,
                      'online', last_seen > now() - interval '10 minutes')
              from public.tpax_devices order by last_seen desc nulls last limit 1),
    'jobs', jsonb_build_object(
      'pending', (select count(*) from public.tpax_jobs where status in ('pending', 'running')),
      'done24h', (select count(*) from public.tpax_jobs where status = 'done' and created_at > now() - interval '24 hours'),
      'error24h', (select count(*) from public.tpax_jobs where status in ('error', 'conflict') and created_at > now() - interval '24 hours')),
    'db', jsonb_build_object(
      'size_bytes', pg_database_size(current_database()),
      'tables', coalesce((select jsonb_agg(t order by (t->>'bytes')::bigint desc) from (
          select jsonb_build_object('name', c.relname, 'rows', greatest(c.reltuples, 0)::bigint,
                                    'bytes', pg_total_relation_size(c.oid)) t
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind = 'r'
          order by pg_total_relation_size(c.oid) desc limit 8) s), '[]'::jsonb))
  );
$$;
revoke all on function public.tasco_admin_health() from public, anon, authenticated;
grant execute on function public.tasco_admin_health() to service_role;
