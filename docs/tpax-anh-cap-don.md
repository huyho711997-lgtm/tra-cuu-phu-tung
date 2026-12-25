# Ảnh và tài liệu cấp đơn từ ERP (b248, b249)
- App gửi lệnh `erp_photos`; extension 1.35.129+ trên máy trung gian đọc ERP (chỉ search_read) bằng phiên ERP đang đăng nhập của trình duyệt đó.
- Kết quả lưu tpax_catalog `erp:<số hồ sơ>`: đơn theo số hợp đồng (bỏ đuôi -N) và đơn cũ cùng biển số có ảnh.
- Ảnh hiển thị thẳng từ file-cdn.baohiemtasco.vn, không chép sang Supabase.
- Nguồn extension `erp-jobs.js` nằm trên máy trung gian (ngoài repo).
- b249: đọc cả chuỗi đơn gốc + sửa đổi bổ sung (root_id); tài liệu từ contract.attachment, PDF giấy chứng nhận (insurance.contract.certification.url) và ir.attachment.
