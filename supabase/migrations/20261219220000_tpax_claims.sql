-- Hồ sơ giám định xe ô tô từ hệ thống TPAX (claim.tpax.vn), do extension "Trợ lý duyệt hồ sơ" trên máy trung gian
-- đẩy lên mỗi 5 phút. App chỉ đọc. Ghi chỉ dành cho admin (tài khoản đăng nhập trong extension).
-- Chỉ thêm bảng/hàm mới, không đổi bảng cũ.

create table if not exists public.tpax_claims (
  so_hs text primary key check (char_length(so_hs) between 3 and 80),
  so_id bigint,
  ma_doi_tac text,
  ma_doi_tac_ql text,
  bien_xe text not null default '',
  ten_kh text not null default '',
  gara text not null default '',
  gdv text not null default '',
  zone text not null default '',
  trang_thai text not null default '',
  ma_trang_thai text not null default '',
  pt_hoan_thanh numeric,
  ngay_mo date,
  ngay_tai_nan date,
  so_tien numeric,
  lh_nv text not null default '',
  so_hd text not null default '',
  gcn text not null default '',
  don_vi_xu_ly text not null default '',
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 30000),
  row_hash text not null default '',
  in_zone boolean not null default true,
  first_seen_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
comment on table public.tpax_claims is 'Hồ sơ giám định ô tô trên TPAX (khu vực của người dùng extension), đẩy từ extension mỗi 5 phút. App chỉ đọc.';
comment on column public.tpax_claims.in_zone is 'false = hồ sơ không còn trong danh sách TPAX ở lần đồng bộ gần nhất.';
create index if not exists tpax_claims_ngay_mo_idx on public.tpax_claims (ngay_mo desc);
create index if not exists tpax_claims_gdv_idx on public.tpax_claims (gdv);
create index if not exists tpax_claims_in_zone_idx on public.tpax_claims (in_zone, ngay_mo desc);

create table if not exists public.tpax_sync_status (
  key text primary key check (char_length(key) between 1 and 40),
  total integer not null default 0,
  changed integer not null default 0,
  scope text not null default '',
  last_run_at timestamptz,
  last_ok_at timestamptz,
  last_error text not null default '',
  updated_by uuid
);
comment on table public.tpax_sync_status is 'Trạng thái lần đồng bộ gần nhất của extension TPAX (để app hiện "cập nhật lúc …").';

alter table public.tpax_claims enable row level security;
alter table public.tpax_sync_status enable row level security;
revoke all on public.tpax_claims, public.tpax_sync_status from anon;
grant select, insert, update, delete on public.tpax_claims, public.tpax_sync_status to authenticated;

drop policy if exists tpax_claims_read on public.tpax_claims;
drop policy if exists tpax_claims_insert on public.tpax_claims;
drop policy if exists tpax_claims_update on public.tpax_claims;
drop policy if exists tpax_claims_delete on public.tpax_claims;
create policy tpax_claims_read on public.tpax_claims for select to authenticated
  using ((select tasco_dir_private.is_active()) and (select tasco_dir_private.has_feature('progress')));
create policy tpax_claims_insert on public.tpax_claims for insert to authenticated
  with check ((select tasco_dir_private.is_admin()));
create policy tpax_claims_update on public.tpax_claims for update to authenticated
  using ((select tasco_dir_private.is_admin())) with check ((select tasco_dir_private.is_admin()));
create policy tpax_claims_delete on public.tpax_claims for delete to authenticated
  using ((select tasco_dir_private.is_admin()));

drop policy if exists tpax_sync_status_read on public.tpax_sync_status;
drop policy if exists tpax_sync_status_write on public.tpax_sync_status;
create policy tpax_sync_status_read on public.tpax_sync_status for select to authenticated
  using ((select tasco_dir_private.is_active()) and (select tasco_dir_private.has_feature('progress')));
create policy tpax_sync_status_write on public.tpax_sync_status for all to authenticated
  using ((select tasco_dir_private.is_admin())) with check ((select tasco_dir_private.is_admin()));

-- Kết thúc một lần đồng bộ: đánh dấu hồ sơ không còn trong danh sách (in_zone=false), hồ sơ có lại thì in_zone=true,
-- ghi trạng thái. SECURITY INVOKER: chạy dưới quyền người gọi nên vẫn bị chính sách RLS (chỉ admin) chặn.
create or replace function public.tpax_claims_sync_finish(p_keep text[], p_total integer, p_changed integer, p_scope text, p_error text default '')
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare gone integer := 0; back integer := 0;
begin
  if coalesce(p_error, '') = '' then
    update public.tpax_claims set in_zone = false where in_zone and so_hs <> all (coalesce(p_keep, '{}'::text[]));
    get diagnostics gone = row_count;
    update public.tpax_claims set in_zone = true where not in_zone and so_hs = any (coalesce(p_keep, '{}'::text[]));
    get diagnostics back = row_count;
  end if;
  insert into public.tpax_sync_status as s (key, total, changed, scope, last_run_at, last_ok_at, last_error, updated_by)
  values ('claims', coalesce(p_total, 0), coalesce(p_changed, 0), coalesce(p_scope, ''), now(),
          case when coalesce(p_error, '') = '' then now() end, left(coalesce(p_error, ''), 500), auth.uid())
  on conflict (key) do update set
    total = case when coalesce(p_error, '') = '' then excluded.total else s.total end,
    changed = case when coalesce(p_error, '') = '' then excluded.changed else s.changed end,
    scope = excluded.scope, last_run_at = excluded.last_run_at,
    last_ok_at = case when coalesce(p_error, '') = '' then excluded.last_ok_at else s.last_ok_at end,
    last_error = excluded.last_error, updated_by = excluded.updated_by;
  return jsonb_build_object('gone', gone, 'back', back);
end;
$$;
revoke all on function public.tpax_claims_sync_finish(text[], integer, integer, text, text) from public, anon;
grant execute on function public.tpax_claims_sync_finish(text[], integer, integer, text, text) to authenticated;

-- Cho app nhận thay đổi theo thời gian thực
do $$ begin
  begin alter publication supabase_realtime add table public.tpax_claims; exception when duplicate_object then null; when undefined_object then null; end;
  begin alter publication supabase_realtime add table public.tpax_sync_status; exception when duplicate_object then null; when undefined_object then null; end;
end $$;
