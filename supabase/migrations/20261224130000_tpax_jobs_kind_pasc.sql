-- b201: đẩy phương án (Làm PASC) lên TPAX.
-- pasc_load: đọc gara + bảng báo giá đang có trên TPAX, ghi tpax_catalog k='pasc:'+so_hs
-- pasc_save: lưu báo giá gara (suaGaraBaoGiaCT), đọc lại đối chiếu; finish=true thì kết thúc báo giá để TPAX tạo phương án
-- Giữ nguyên mọi loại lệnh đang có.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send',
  'dg_load','dg_save','dg_approve','dg_return','contract_pdf','pasc_load','pasc_save'
]::text[]));
