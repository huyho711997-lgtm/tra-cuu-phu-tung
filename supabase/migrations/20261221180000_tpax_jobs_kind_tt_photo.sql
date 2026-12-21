-- b112: cho phép lệnh tt_photo (đẩy ảnh tổn thất vào hạng mục TPAX, tạo hạng mục thiếu). Chỉ nới danh sách kind, giữ nguyên các kind cũ.
-- Đã áp dụng lên Supabase yxwmcpoklxpzlikxojez ngày 21/12/2026.
alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array['accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo']::text[]));
