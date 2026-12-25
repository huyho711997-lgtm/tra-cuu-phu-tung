# Ảnh và tài liệu cấp đơn từ ERP (b248, b249)
- App gửi lệnh `erp_photos`; extension 1.35.129+ trên máy trung gian đọc ERP (chỉ search_read) bằng phiên ERP đang đăng nhập của trình duyệt đó.
- Kết quả lưu tpax_catalog `erp:<số hồ sơ>`: đơn theo số hợp đồng (bỏ đuôi -N) và đơn cũ cùng biển số có ảnh.
- Ảnh hiển thị thẳng từ file-cdn.baohiemtasco.vn, không chép sang Supabase.
- Nguồn extension `erp-jobs.js` nằm trên máy trung gian (ngoài repo).
- b249: đọc cả chuỗi đơn gốc + sửa đổi bổ sung (root_id); tài liệu từ contract.attachment, PDF giấy chứng nhận (insurance.contract.certification.url) và ir.attachment.

## b252: xem nhanh báo giá trong trình xem ảnh
- b253: hai nút "Cấp đơn", "Báo giá" nằm trên thanh công cụ, thay nút thu nhỏ/phóng to (vẫn chụm hai ngón hoặc chạm đúp). Chạm lại nút đang bật để đóng.
- Báo giá lấy từ ảnh thuộc hạng mục "Báo giá" của hồ sơ (chỉ ảnh, chưa đọc PDF). Ảnh chưa nét được tải bản gốc khi xem tới.

## b255: khối tài liệu gọn lại
Mỗi đơn một thẻ thu gọn được (đơn cũ cùng biển số đóng sẵn); ảnh và PDF cùng cỡ ô trong một lưới.
