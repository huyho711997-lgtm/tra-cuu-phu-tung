-- b205: phương án & trình duyệt PASC từ app.
-- pasc_plan_load: đọc phương án, đánh giá, người duyệt (tpax_catalog k='pasc2:'+so_hs)
-- pasc_plan_save: lưu số vụ / miễn thường / khấu hao / giảm trừ / đánh giá bồi thường viên, đọc lại đối chiếu
-- pasc_submit: trình duyệt sau khi người dùng xác nhận; không duyệt
-- Giữ nguyên mọi loại lệnh đang có.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send',
  'dg_load','dg_save','dg_approve','dg_return','contract_pdf','pasc_load','pasc_save',
  'pasc_plan_load','pasc_plan_save','pasc_submit'
]::text[]));
