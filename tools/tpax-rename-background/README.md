# Đồng bộ nền đổi tên và giữ ảnh (1.35.107)

Sau bản 1.35.106, chạy `node tools/tpax-rename-background/install.cjs "<thư mục extension>"` và tải lại extension. Script sao lưu hai file, kiểm thử mô phỏng mã ảnh thay đổi sau khi TPAX đổi tên, chỉ thử lại đọc chứ không thử lại lưu.

Nếu tên đã lưu tại TPAX, cập nhật bản sao app ngay cả khi hậu kiểm có cảnh báo. Khi TPAX xác nhận đủ số ảnh trong nhóm mới: nếu ID ổn định, cập nhật nhóm ảnh cache theo đúng hồ sơ/mã/ID, giữ nguyên ảnh; nếu ID được cấp lại, làm mới danh sách từ nguồn. Không sửa ảnh hay giá trên TPAX chỉ vì kiểm tra lại.

App hiển thị tên mới cùng ảnh hiện có trước, gửi đúng một lệnh nền, đọc lại dữ liệu không phủ màn hình. Nếu lệnh thất bại trước khi ghi, trả tên cũ và báo lỗi; nếu kết quả chưa chắc chắn, theo dõi lệnh đã tạo, không tự lưu lại.
