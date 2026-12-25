-- Thêm loại lệnh erp_photos (lấy ảnh cấp đơn từ ERP). Chỉ mở rộng danh sách, không đổi quyền.
alter table public.tpax_jobs drop constraint tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud','doc_review',
  'claim_approve','price_get','price_save','guarantee_send','dg_load','dg_save','dg_approve','dg_return','contract_pdf',
  'pasc_load','pasc_save','pasc_plan_load','pasc_plan_save','pasc_submit','case_back','claim_log','claim_chat','claim_file','erp_photos']::text[]));
