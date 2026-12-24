-- b206: ảnh hồ sơ TPAX lưu tạm chuyển sang tài khoản Cloudinary riêng. Mỗi bộ ảnh ghi tài khoản đang giữ nó để xem / xoá đúng chỗ.
-- null = bộ tạo trước b206, nằm ở tài khoản chung (CLOUDINARY_*).
alter table public.tpax_cloud_sets add column if not exists cloud_name text;
