# Đồng bộ mã dòng tổn thất gốc (1.35.108)

Cài sau 1.35.107: `node tools/tpax-rename-identity/install.cjs "<thư mục extension>"`, tải lại extension. Script sao lưu và kiểm thử trước khi ghi hai file extension.

Hồ sơ giai đoạn 04/05 luôn đọc bảng danh mục giám định gốc. Ghép số liệu giá từ bảng bồi thường theo mã hạng mục + đối tượng + loại hình duy nhất. Giữ cả ID bồi thường và ID dòng giám định (`inspection_bt`), không coi hai trường này là một. Không bỏ kiểm tra hồ sơ, đối tượng, ảnh, tình trạng và xung đột.

Biểu mẫu compact nhóm ba tùy chọn nghiệp vụ, giữ quy trình hiển thị trước và đồng bộ nền. Kiểm thử thực tế chỉ đọc: cùng một hạng mục trên TPAX có ID bảng bồi thường khác ID giám định, và cả 10 hạng mục được đồng bộ lại; không tự đổi tên hồ sơ.
