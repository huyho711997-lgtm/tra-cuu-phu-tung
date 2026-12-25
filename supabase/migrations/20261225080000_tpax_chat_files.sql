-- b230: ảnh / tệp trong chat hồ sơ. Kho riêng tpax-chat (không công khai, chỉ admin), lệnh claim_file chỉ đọc.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('tpax-chat','tpax-chat',false,10485760,
  array['image/jpeg','image/png','image/gif','image/webp','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists tpax_chat_admin on storage.objects;
create policy tpax_chat_admin on storage.objects for all to authenticated
  using (bucket_id='tpax-chat' and (select tasco_dir_private.is_admin())) with check (bucket_id='tpax-chat' and (select tasco_dir_private.is_admin()));
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send',
  'dg_load','dg_save','dg_approve','dg_return','contract_pdf','pasc_load','pasc_save',
  'pasc_plan_load','pasc_plan_save','pasc_submit','case_back','claim_log','claim_chat','claim_file'
]::text[]));
