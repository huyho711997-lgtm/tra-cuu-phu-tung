# Đọc GPLX / đăng kiểm bằng AI ngay tại khối (b216)

- Nút **Đọc giấy tờ** ở hai khối Giấy phép lái xe và Đăng kiểm (tab Thông tin), chỉ hiện khi `tascoAiAllowed()`.
- Nguồn ảnh: giấy tờ TPAX (`ph.list`, loại TL/CPL; ảnh đúng mục được chọn sẵn), ảnh Drive (`tpax_claim_files`, `ho_so`), thư viện ảnh, chụp mới. Tối đa 4 ảnh mỗi lần.
- Ảnh TPAX dùng bản nét Cloudinary, không có thì xin ảnh gốc qua `phFullFor` (cần máy trung gian).
- Đọc bằng `TascoAsk.readDocument` với mô hình người dùng đã chọn; đăng kiểm thiếu ngày thì hỏi lại `focus:'dkDates'`.
- `ocrMerge`: bỏ ảnh khác biển số, báo khác tên lái xe, báo hai ảnh đọc khác nhau, bỏ ngày hết hạn trước ngày cấp, hạng chỉ lấy trong danh mục TPAX.
- Kết quả chỉ điền vào form và đánh dấu ô AI đổi (kèm giá trị cũ). Không tự lưu, không tải ảnh lên hồ sơ.

## b387: Số đăng kiểm = số seri tem KĐ (cả giấy mẫu mới xe điện)

- Giấy kiểm định mẫu mới (kể cả "sử dụng động cơ điện") in nhiều số: số chứng nhận `Số: 26KĐG/006549/4702D`, số phiếu `08516/26`, số quản lý `4702D - 16016`, số seri tem `XB-0034815`. TPAX lưu ở "Số đăng kiểm" là **số seri tem**.
- `DOC_OCR_PROMPT` (mobile.html) chỉ rõ lấy dòng "Số seri tem KĐ", không lấy các số kia. Thêm `DOC_DKSERIAL_PROMPT` / `focus:'dkSerial'`: ô Đọc giấy tờ hỏi riêng số seri một lần khi lần đọc đầu không ra.
- `anSeri` (tasco-tpax-claims.js): lấy số dạng 2 chữ cái + 6–8 chữ số trong chuỗi AI trả (kể cả khi kèm nhãn), giữ dấu gạch; bỏ chuỗi có "/", chữ Đ hoặc bắt đầu bằng số.
- Ô hồ sơ còn trống mà AI không đọc ra thì ghi "AI chưa đọc được" tại ô và câu báo nêu rõ mục thiếu, không còn báo "khớp, không có gì cần sửa".
- Máy trung gian đọc nền dùng câu lệnh app gửi kèm nên nhận câu lệnh mới ngay; lượt hỏi riêng số seri chưa có ở `tpax-ai-worker.cjs` (app vẫn lọc số sai bằng `anSeri`).
