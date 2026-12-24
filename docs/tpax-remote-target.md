# Ngăn đẩy nhầm hồ sơ giám định từ xa
Trước đây Mã vụ tổn thất lưu trong hồ sơ nguồn được ưu tiên ngay, không kiểm tra các vụ khác cùng biển số. Từ bản 171, luôn liệt kê tất cả hồ sơ đang đồng bộ cùng biển số chính xác, đầy đủ số hồ sơ, ngày tai nạn, gara và trạng thái. Người dùng chọn hồ sơ nhận rõ ràng; nếu mã/ngày khác hoặc thiếu, hoặc đã từng đẩy sang đích khác, cần xác nhận khác biệt trước khi ghi. Cho phép đổi đích trước khi gửi. Không tự ghi đè mã/ngày hồ sơ nguồn.
Kiểm tra lại số hồ sơ, số ID TPAX, biển số, ngày tai nạn, phạm vi và hồ sơ nguồn trước khi gửi; nếu có lệnh đang chờ/chạy sang đích khác thì dừng. Tất cả lệnh ghi mang thông tin xác nhận đích `changes.target`; extension 1.35.101 kiểm tra lại trước khi chạy và chặn lệnh remote từ app cũ chưa xác nhận. Các lệnh nghiệp vụ khác giữ nguyên. Không tự xóa, chuyển hoặc sửa dữ liệu đã ghi. Lịch sử hiển thị số hồ sơ thực sự đã nhận.
Cài bản extension bằng `tools/tpax-remote-target/install.ps1 -Extension <extension 1.35.100>`, reload đúng tiện ích đang bật, không làm thay đổi quyền.

### b194 — Theo dõi lại lệnh đẩy đã giao

- Hết thời gian chờ 40 phút không có nghĩa lệnh đã thất bại. App giữ các ID lệnh và chỉ hiện **Xem tiến độ**, không tải ảnh/lập lệnh lần nữa. Mở lại màn với lệnh pending/running thì đọc lại tiến độ trước khi kiểm tra điều kiện ghi; không giới hạn 6 giờ.
- Trước khi gửi, đọc lại lệnh đang chạy cùng nguồn + số hồ sơ nhận và biên nhận đã xong; nếu không đọc được thì không gửi. Chỉ lần đã kết thúc mới có thể kiểm tra lại mục còn lại; vẫn phải xác minh đúng đích và 3 điều kiện trực tiếp TPAX. Khi đẩy tiếp, yêu cầu đọc mới danh sách ảnh trước khi gửi.
- Chấm máy trung gian chỉ xác nhận có tab TPAX mở, không xác nhận phiên đăng nhập. Kiểm thử mô phỏng queue/staging, không ghi hồ sơ thực. Hai thiết bị bấm hoàn toàn đồng thời vẫn cần chặn ở tầng server (chưa thay đổi DB).
