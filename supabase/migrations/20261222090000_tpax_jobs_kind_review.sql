-- b131: lệnh của màn Duyệt hồ sơ trên app (đánh giá giấy tờ, duyệt hồ sơ, khung duyệt giá, gửi bảo lãnh)
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send'
]::text[]));
