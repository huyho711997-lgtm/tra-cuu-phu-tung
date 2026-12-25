# Tải ảnh lên Drive nhanh (b226)

**Trước đây:** 4 luồng, ảnh trung bình ~1,35 MB, mỗi ảnh mất ~2 giây chỉ để máy chủ tìm lại 3 thư mục. 310 ảnh mất ~7 phút.

**Máy chủ `tasco-drive`, action `session`**
- Nhớ mã thư mục `hồ sơ + loại` 2 phút trong bộ nhớ instance (giữ promise nên nhiều ảnh đến cùng lúc chỉ tìm một lần). Thư mục bị xóa (404) thì tìm lại một lần.
- Google giới hạn tốc độ trả `429 RATE_LIMITED`, không báo nhầm `DRIVE_FULL`. Tìm thư mục lỗi thì dừng, không tạo thư mục trùng tên.

**App (`tasco-tpax-claims.js`, `mobile.html` → `TascoDrive`)**
- `UP_PAR` = 10 luồng. Google bận hoặc mạng ngắt thì giảm 2 (không dưới `UP_MIN` = 3), êm 5 giây thì tăng dần lại.
- `UP_IMG`: giấy tờ 2200 px, ảnh tổn thất 2000 px (TPAX tự thu về 1800 px, AI đọc giấy tờ ở 2200 px). Ảnh dưới 500 KB và PDF giữ nguyên. Nén tối đa 2 ảnh một lúc để không tràn bộ nhớ iPhone.
- `upExif`: chép EXIF gốc (giờ chụp, GPS, máy chụp) sang ảnh nén, đặt chiều xoay = 1 vì ảnh nén đã xoay đúng.
- `upSent`: tệp đã lên Drive mà ghi danh sách lỗi thì "Tải tiếp" chỉ ghi lại, không đẩy trùng.
- iPhone tạm dừng tải khi thoát app: giữ màn hình sáng (`upWake`) và nhắc người dùng.

Đo giả lập trong Chrome (đường lên 1,6 MB/giây): 310 ảnh từ ~437 giây còn ~122 giây.

Test: `tests/tpax-tai-nhanh.test.cjs`.

## Xem ảnh Drive không hết bộ nhớ (b236)

- Ô nhỏ (lưới Tất cả ảnh, danh sách tệp, bảng OCR, AI đọc giấy tờ) dùng `thumbUrl`: ảnh 360 px do Drive tạo sẵn, lấy qua `tasco-drive` action `thumb`. Drive chưa tạo kịp (NO_THUMB) thì app tự thu nhỏ, lần lượt từng ảnh.
- `blobUrl` (ảnh gốc) chỉ còn cho xem tệp lẻ, giữ tối đa 4 ảnh.
- Trình xem ảnh nhận mục có `load(signal)` và `thumb()`: mở ngay bằng ảnh nhỏ, chỉ tải ảnh gốc của ảnh đang xem và hai ảnh kề bên, rời xa thì hủy tải và trả bộ nhớ. Mục không có `load` chạy như cũ.

## Tải lên chạy ngầm (b238)

- `upJobs`: mỗi lần chọn ảnh là một lượt, chạy lần lượt bằng `upRun` (vẫn tối đa `UP_PAR` luồng), không gắn với bảng hay hồ sơ đang mở. Nút "Thêm" trong danh sách tệp cũng đi qua đây.
- Đóng bảng không hủy tải. Nút nổi `.tp-ud` (lớp 9590: trên hồ sơ, dưới các bảng) hiện % ở mọi màn hình, kéo lên xuống được, chạm để mở bảng. Xong tự ẩn sau 6 giây; còn tệp lỗi thì giữ lại để tải tiếp.
- Đăng xuất/đổi tài khoản: `upDrop` dừng và bỏ hết. Nút "Cập nhật ứng dụng" gọi `TascoDriveQueue.leave()` để hỏi trước.
- Giới hạn: hàng đợi nằm trong bộ nhớ. Thoát app thì tạm dừng; tắt hẳn hoặc nạp lại app thì mất phần chưa tải.

Test: `tests/tpax-tai-ngam.test.cjs`.

## App iPhone: thoát app vẫn tải (b239, vỏ `TascoApp/4`)

- Web nén ảnh, xin phiên tải (`tasco-drive` action `session`) rồi giao tệp cho iPhone qua `tasco-bg-upload.js` → plugin `TascoBgUpload` → `TascoBgUploader.swift` (background `URLSession`). Giao xong (`j.handed`) là thoát app, khóa máy đều được.
- Tải xong, máy gửi **phiếu** (`ticket`) cho action `commit` để ghi vào `tpax_claim_files`. Phiếu do máy chủ ký HMAC (hồ sơ, loại, dung lượng, người tải, thư mục, hạn 8 ngày), chỉ cấp cho quản trị viên; `commit` đối chiếu tệp thật trên Drive trước khi ghi, gửi lại không trùng (`drive_file_id` là duy nhất).
- Danh sách nằm trong máy (`Application Support/tasco-up/danh-sach.json`). Mở lại app thì `bgBack` dựng lại các lượt của đúng tài khoản. Vuốt tắt hẳn app thì iOS hủy việc tải; mở lại app là tự tải tiếp (`reconcile`).
- Lỗi mạng/Google bận: tự thử lại 8 lần, giãn dần. Phiên hết hiệu lực: web tự xin phiên mới một lần, không cần chọn lại ảnh.
- Đăng xuất: ẩn trên app, phần đã giao vẫn tải nốt cho hồ sơ của người đã chọn.
- Web, vỏ cũ hoặc máy chủ không cấp phiếu: tải như b238.

Test: `tests/tpax-tai-nen.test.cjs`; chạy thật trên iPhone giả lập: workflow `ios-bg-upload-test.yml` (`native/tests/bg-upload/run.sh`).
