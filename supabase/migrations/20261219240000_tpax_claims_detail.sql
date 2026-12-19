-- Thông tin chi tiết hồ sơ lấy từ TPAX (xemToanBoThongTinHoSoBoiThuong), chỉ thêm cột, không đổi hành vi cũ.
alter table public.tpax_claims add column if not exists detail jsonb, add column if not exists detail_at timestamptz;
