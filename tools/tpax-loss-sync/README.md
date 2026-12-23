# Đồng bộ tổn thất giai đoạn giám định (1.35.105)

Sau khi extension 1.35.104 được cài, đóng các tác vụ TPAX đang chạy rồi chạy:

```powershell
node tools/tpax-loss-sync/install.cjs "<thư mục extension>"
```

Script kiểm tra phiên bản, điểm neo, 6 tình huống mô phỏng, cú pháp JS,
tạo bản sao lưu hai file và cập nhật manifest. Tải lại đúng extension trong Brave.

- Khi hồ sơ ở trạng thái 04/05 chưa có bảng bồi thường, đọc danh mục
  giám định trực tiếp bằng API getcategories của TPAX. Không gửi thay đổi lên TPAX.
- Chỉ chấp nhận đúng ID/đối tác, không lấy giấy tờ làm tổn thất và không
  thay bảng hiện có bằng dữ liệu sai cấu trúc.
- Hạng mục đã có từ giai đoạn bồi thường tiếp tục dùng nguồn cũ.
- Hồ sơ giám định được kiểm tra lại định kỳ 15 phút, giới hạn 24 hồ sơ/lượt,
  ưu tiên hồ sơ chưa cập nhật hoặc dòng danh sách thay đổi.

Kiểm chứng thực tế: đồng bộ một hồ sơ Chờ giám định chi tiết đã trả 10 hạng mục,
hiển thị trong tab Tổn thất. Không chỉnh sửa hồ sơ trên TPAX.
