# Ảnh cấp đơn từ ERP (b248)
- App gửi lệnh `erp_photos`; extension 1.35.128+ trên máy trung gian đọc ERP (chỉ search_read) bằng phiên ERP đang đăng nhập của trình duyệt đó.
- Kết quả lưu tpax_catalog `erp:<số hồ sơ>`: đơn theo số hợp đồng (bỏ đuôi -N) và đơn cũ cùng biển số có ảnh.
- Ảnh hiển thị thẳng từ file-cdn.baohiemtasco.vn, không chép sang Supabase.
- Nguồn extension `erp-jobs.js` nằm trên máy trung gian (ngoài repo).
