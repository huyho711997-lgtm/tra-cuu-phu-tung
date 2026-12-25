# Đẩy ảnh lên TPAX chạy ngầm (b241)

Áp dụng cho mọi chỗ thêm ảnh trong hồ sơ TPAX: giấy tờ (`tpUpload`), ảnh xe (`xeUpload`), ảnh hạng mục (`ttAddPhotos`), hạng mục mới (`ttNew`). Tất cả đi qua `tpUploadBox`.

- **Hiện ngay:** `pqAdd` cho ảnh vào đúng mục trong lúc nén (`pqPhotos`, `pqBtn`). Giấy tờ không có bước xác nhận; ảnh xe và hạng mục có một bước `pqAsk`, bấm đẩy là đóng.
- **Hàng đợi `tasco-tpax-push.js`:** ảnh -> kho `tpax-cache` -> lệnh `tpax_jobs` (6 ảnh/lệnh) -> chờ máy trung gian. Lưu trong IndexedDB `tasco-tpax-push` tới khi xong, theo tài khoản; tắt app mở lại chạy tiếp.
- **Không trùng:** mã lệnh (`tpax_jobs.id`) do app đặt và lưu trước khi gửi. Máy trung gian không tự chạy lại; app cũng không tự gửi lại lệnh đã báo lỗi, chỉ người dùng bấm "Đẩy lại" (đúng các lô lỗi, lệnh mới).
- Tạo hạng mục: lô `create` xong mới gửi lô `append`.
- **Xong:** `pqRefresh` xin `photos_list` một lần, `pqMatch` thay ảnh chờ bằng ảnh thật và giữ bản nét vừa chọn (`pqLocal`) tới khi đóng hồ sơ. Không thông báo.
- **Lỗi:** thẻ báo `.tp-pqb`, dấu ! trên ảnh, mục ghi "Chưa lên TPAX" và không tính là đã có. Chạm vào để xem lý do, đẩy lại hoặc bỏ ảnh. Máy trung gian không nhận sau 5 phút thì nhắc một lần, ảnh vẫn chờ.

Test: `tests/tpax-day-ngam.test.cjs`, `tests/tpax-anh-xe.test.cjs`.
