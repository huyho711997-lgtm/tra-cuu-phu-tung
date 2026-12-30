-- Câu gara hỏi qua Zalo (extension gara-hoi.js ghi, admin duyệt trả lời trên app). Chỉ admin đọc, ghi.
create table if not exists public.tpax_zalo_hoi (
  id bigint generated always as identity primary key,
  chat text not null check (char_length(chat) <= 120),
  noi_dung text not null check (char_length(noi_dung) <= 300),
  bien_so text not null check (char_length(bien_so) <= 20),
  trang_thai text not null default 'moi' check (trang_thai in ('moi','da_tra_loi','bo_qua')),
  tao_luc timestamptz not null default now()
);
alter table public.tpax_zalo_hoi enable row level security;
revoke all on public.tpax_zalo_hoi from anon;
grant select, insert, update, delete on public.tpax_zalo_hoi to authenticated;
drop policy if exists tpax_zalo_hoi_admin on public.tpax_zalo_hoi;
create policy tpax_zalo_hoi_admin on public.tpax_zalo_hoi for all to authenticated
  using ((select tasco_dir_private.is_admin())) with check ((select tasco_dir_private.is_admin()));
