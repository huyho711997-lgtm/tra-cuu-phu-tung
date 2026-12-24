# Đọc GPLX / đăng kiểm bằng AI ngay tại khối (b216)

- Nút **Đọc giấy tờ** ở hai khối Giấy phép lái xe và Đăng kiểm (tab Thông tin), chỉ hiện khi `tascoAiAllowed()`.
- Nguồn ảnh: giấy tờ TPAX (`ph.list`, loại TL/CPL; ảnh đúng mục được chọn sẵn), ảnh Drive (`tpax_claim_files`, `ho_so`), thư viện ảnh, chụp mới. Tối đa 4 ảnh mỗi lần.
- Ảnh TPAX dùng bản nét Cloudinary, không có thì xin ảnh gốc qua `phFullFor` (cần máy trung gian).
- Đọc bằng `TascoAsk.readDocument` với mô hình người dùng đã chọn; đăng kiểm thiếu ngày thì hỏi lại `focus:'dkDates'`.
- `ocrMerge`: bỏ ảnh khác biển số, báo khác tên lái xe, báo hai ảnh đọc khác nhau, bỏ ngày hết hạn trước ngày cấp, hạng chỉ lấy trong danh mục TPAX.
- Kết quả chỉ điền vào form và đánh dấu ô AI đổi (kèm giá trị cũ). Không tự lưu, không tải ảnh lên hồ sơ.
