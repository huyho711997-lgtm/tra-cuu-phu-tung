-- b130: kho ảnh hồ sơ TPAX trên Cloudinary. Mỗi lần mở hồ sơ, extension trên máy trung gian tải ảnh gốc từ TPAX lên Cloudinary
-- (riêng tư, type=authenticated) bằng chữ ký của Edge Function tasco-tpax-cloud; app xem bằng đường dẫn có chữ ký.
-- Một bộ ảnh (token) giữ 1 ngày rồi Edge Function xoá trên Cloudinary và xoá dòng (cascade sang tpax_cloud_photos).
create table if not exists public.tpax_cloud_sets (
  token text primary key check (token ~ '^[a-f0-9]{24}$'),
  so_hs text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 day'
);
create index if not exists tpax_cloud_sets_so_idx on public.tpax_cloud_sets (so_hs, expires_at desc);
create index if not exists tpax_cloud_sets_exp_idx on public.tpax_cloud_sets (expires_at);
alter table public.tpax_cloud_sets enable row level security;
revoke all on public.tpax_cloud_sets from anon;
grant select on public.tpax_cloud_sets to authenticated;
drop policy if exists tpax_cloud_sets_read on public.tpax_cloud_sets;
create policy tpax_cloud_sets_read on public.tpax_cloud_sets for select to authenticated using ((select tasco_dir_private.is_admin()));
-- Tạo/xoá bộ ảnh chỉ qua Edge Function (service role).

create table if not exists public.tpax_cloud_photos (
  token text not null references public.tpax_cloud_sets(token) on delete cascade,
  so_hs text not null,
  bt bigint not null,
  public_id text not null,
  width int, height int, bytes int,
  created_at timestamptz not null default now(),
  primary key (token, bt),
  check (public_id = 'tpax/' || token || '/' || bt::text)
);
create index if not exists tpax_cloud_photos_so_idx on public.tpax_cloud_photos (so_hs);
alter table public.tpax_cloud_photos enable row level security;
revoke all on public.tpax_cloud_photos from anon;
grant select, insert, update, delete on public.tpax_cloud_photos to authenticated;
drop policy if exists tpax_cloud_photos_read on public.tpax_cloud_photos;
create policy tpax_cloud_photos_read on public.tpax_cloud_photos for select to authenticated using ((select tasco_dir_private.is_admin()));
-- Extension (tài khoản quản trị) ghi dòng sau khi tải ảnh lên: chỉ vào bộ còn hạn, đúng số hồ sơ của bộ.
drop policy if exists tpax_cloud_photos_insert on public.tpax_cloud_photos;
create policy tpax_cloud_photos_insert on public.tpax_cloud_photos for insert to authenticated with check (
  (select tasco_dir_private.is_admin()) and exists (select 1 from public.tpax_cloud_sets s where s.token = tpax_cloud_photos.token and s.so_hs = tpax_cloud_photos.so_hs and s.expires_at > now()));
drop policy if exists tpax_cloud_photos_update on public.tpax_cloud_photos;
create policy tpax_cloud_photos_update on public.tpax_cloud_photos for update to authenticated
  using ((select tasco_dir_private.is_admin()))
  with check ((select tasco_dir_private.is_admin()) and exists (select 1 from public.tpax_cloud_sets s where s.token = tpax_cloud_photos.token and s.so_hs = tpax_cloud_photos.so_hs and s.expires_at > now()));
drop policy if exists tpax_cloud_photos_delete on public.tpax_cloud_photos;
create policy tpax_cloud_photos_delete on public.tpax_cloud_photos for delete to authenticated using ((select tasco_dir_private.is_admin()));

-- Lệnh mới photos_cloud cho máy trung gian. Giữ nguyên các kind cũ.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array['accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud']::text[]));
