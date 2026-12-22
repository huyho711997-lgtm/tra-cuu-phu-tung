-- b152: lệnh claim_chat - gửi tin nhắn vào khung chat của hồ sơ trên claim.tpax.vn.
-- changes: { text } ; extension ở máy trung gian mở hồ sơ, điền khung chat và bấm gửi, rồi trả kết quả như các lệnh khác.
-- Giữ nguyên mọi loại lệnh đang có.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send',
  'dg_load','dg_save','dg_approve','dg_return','claim_chat'
]::text[]));
