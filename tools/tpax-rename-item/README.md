# Đổi tên hạng mục trên TPAX (extension 1.35.106)

Cài sau extension 1.35.105: `node tools/tpax-rename-item/install.cjs "<thư mục extension>"`, sau đó tải lại extension. Script kiểm tra điểm neo, 12 tình huống mô phỏng, cú pháp và sao lưu trước khi thay hai file extension.

Chỉ hỗ trợ giai đoạn giám định chi tiết (04/05) cho vật chất xe VCX. Không đổi tên sau khi trình PASC; không gộp hạng mục hay ảnh đã có. Form app chọn đúng mã/ten từ danh mục gốc. Kiểm tra chỉ đọc trước khi cho lưu, không tự gửi yêu cầu lưu. Relay kiểm tra danh tính hồ sơ và đối tượng, trạng thái và ảnh phân trang trước khi gọi classifyCategoriesDamage với hang_muc_cu / hang_muc. Đọc lại để xác nhận ảnh, số lượng, giá. Nếu kết quả không chắc chắn, không tự thử lại. Không sửa hồ sơ thật trong kiểm thử mô phỏng.
