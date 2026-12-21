# Chuông thông báo tại Trang chủ TASCO

Chuông cạnh ảnh đại diện hiển thị tối đa 60 thông báo gần nhất của tài khoản Firebase đang dùng trong Giám định từ xa. Có dấu chưa đọc, mở đúng hồ sơ khi người dùng đã đăng nhập và có quyền, cùng thao tác đánh dấu đã đọc. Nút bật/tắt thông báo màn hình khoá vẫn nằm trong Giám định từ xa. Trang chủ chỉ đọc khi đang mở và không đọc khi khoá màn hình.

Lịch sử bắt đầu từ lúc bộ gửi mới hoạt động. Không nhập lại thông báo cũ, không cần bật nhận trên màn hình khoá để lịch sử ghi nhận các loại sự kiện đã bật trong Cài đặt thông báo. Hiện cùng phạm vi với bộ gửi Windows thử nghiệm: chỉ tài khoản nhận đã xác minh, không theo dõi hồ sơ của tài khoản khác.

## Triển khai

1. Kiểm tra Firebase Rules đang chạy và sao chép một bản tạm riêng. Thêm **chỉ** nhánh `caseNoticeInbox` mới bằng `server/case-web-push/windows/inbox-rules.cjs` với đúng cặp UID đã cấu hình; kiểm tra diff trước khi áp dụng. Không sửa các nhánh hiện tại. Nhánh mới chỉ cho bộ gửi thêm mục bất biến và chủ tài khoản đọc, đánh dấu đã đọc.
2. Triển khai GitHub Pages và cập nhật tác vụ Windows như bản trước. Không đổi cấu hình, khoá hoặc mật khẩu. Bộ gửi vẫn gửi Web Push nếu nhánh lịch sử gặp sự cố. Không cần cài IPA mới.
3. Mở Trang chủ bản TASCO và thử chuông; kiểm tra số chưa đọc, mở đúng hồ sơ, chuyển tài khoản và trạng thái trống. Có thể kiểm tra trên Emulator với dữ liệu mẫu, không dùng hồ sơ khách thật để thử.

## Xoá thông báo

- Vuốt một dòng sang trái để hiện nút Xoá; vuốt quá nửa dòng rồi thả tay là xoá luôn. Trên máy tính: rê chuột vào dòng để hiện nút thùng rác, hoặc nhấn Delete khi dòng đang chọn.
- "Xoá tất cả" ở thanh trên danh sách, có hỏi xác nhận. Chỉ xoá các mục cũ hơn hoặc bằng mục mới nhất đang hiện, nên thông báo vừa tới trong lúc chờ không bị xoá.
- Sau khi xoá có 5 giây để Hoàn tác. Hết 5 giây, đóng bảng hoặc chuyển app ra nền thì mới xoá thật trên Firebase (PATCH các mục về `null`).
- Cần Rules cho chủ tài khoản xoá mục của mình. Ở `caseNoticeInbox/$uid/items/$id`, thêm vào cuối `.write`:
  `|| (auth != null && auth.uid === $uid && data.exists() && !newData.exists())`
  Bộ gửi vẫn chỉ thêm được mục mới; không ai xoá được hộp thư của người khác.
