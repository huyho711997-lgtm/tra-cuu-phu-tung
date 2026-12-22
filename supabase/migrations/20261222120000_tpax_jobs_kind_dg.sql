-- b134: lệnh cho tab "Duyệt giá" (làm lại đúng Khung duyệt giá của extension).
-- dg_load: đọc tờ trình (Liet_ke_trang -> Liet_ke_chi_tiet + xemBangGiaChiTiet + xemToanBoThongTinHoSoBoiThuong -> LayChiTietTinhToan), ghi tpax_catalog k='dg:'+so_hs
-- dg_save: previewDuyet + saveDuyet theo nhóm (lh_nv, so_id_doi_tuong), đọc lại đối chiếu
-- dg_approve / dg_return: điền ý kiến rồi Duyệt / Từ chối tờ trình
-- Giữ nguyên mọi loại lệnh đang có.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array[
  'accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud',
  'doc_review','claim_approve','price_get','price_save','guarantee_send',
  'dg_load','dg_save','dg_approve','dg_return'
]::text[]));
