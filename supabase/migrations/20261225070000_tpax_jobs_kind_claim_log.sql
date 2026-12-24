-- b227: lịch sử & chat hồ sơ. claim_log: chỉ đọc (tpax_catalog k='ls:'+so_hs). claim_chat: gửi một tin vào chat hồ sơ.
-- Giữ nguyên mọi loại lệnh đang có.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send',
  'dg_load','dg_save','dg_approve','dg_return','contract_pdf','pasc_load','pasc_save',
  'pasc_plan_load','pasc_plan_save','pasc_submit','case_back','claim_log','claim_chat'
]::text[]));
