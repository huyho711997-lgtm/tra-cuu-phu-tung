alter table public.tpax_zalo_hoi add column if not exists anh_gui jsonb;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zalo-anh', 'zalo-anh', false, 1048576, array['image/jpeg']) on conflict (id) do nothing;
create policy zalo_anh_admin_read on storage.objects for select to authenticated using (bucket_id = 'zalo-anh' and public.is_admin());
create policy zalo_anh_admin_add on storage.objects for insert to authenticated with check (bucket_id = 'zalo-anh' and public.is_admin());
create policy zalo_anh_admin_del on storage.objects for delete to authenticated using (bucket_id = 'zalo-anh' and public.is_admin());
