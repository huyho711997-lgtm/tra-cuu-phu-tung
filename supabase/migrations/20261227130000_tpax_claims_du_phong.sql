alter table public.tpax_claims add column if not exists du_phong bigint;
comment on column public.tpax_claims.du_phong is 'Ước theo điểm (dự phòng) đọc từ TPAX khi mở/lưu bảng dự phòng; so_tien là ước tổn thất từ danh sách';
