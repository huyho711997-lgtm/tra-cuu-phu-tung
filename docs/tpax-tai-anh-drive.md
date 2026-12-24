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
