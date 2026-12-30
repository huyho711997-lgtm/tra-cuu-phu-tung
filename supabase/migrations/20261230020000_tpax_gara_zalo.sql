-- Người / nhóm Zalo nhận tài liệu của từng gara (Gửi gara). Chỉ admin đọc, ghi.
create table if not exists public.tpax_gara_zalo (
  gara text primary key,
  loai text not null check (loai in ('ca_nhan','nhom')),
  ten text not null check (char_length(ten) between 1 and 120),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.tpax_gara_zalo enable row level security;
revoke all on public.tpax_gara_zalo from anon;
grant select, insert, update, delete on public.tpax_gara_zalo to authenticated;
drop policy if exists tpax_gara_zalo_admin on public.tpax_gara_zalo;
create policy tpax_gara_zalo_admin on public.tpax_gara_zalo for all to authenticated
  using ((select tasco_dir_private.is_admin())) with check ((select tasco_dir_private.is_admin()));
