# Thông báo hồ sơ giám định từ xa trên iPhone

Bản đầu chỉ báo **hồ sơ do tài khoản Firebase đang đăng ký tạo**: từ Chờ garage sang Đã gửi hoặc khi được trả lại. Không báo khi vừa tạo hồ sơ hoặc khi sửa ảnh nhưng trạng thái không đổi. Nội dung trên màn hình khóa không có tên khách, biển số, mã hay đường dẫn hồ sơ. Chạm thông báo mở mục Giám định từ xa, qua khóa và đăng nhập hiện tại của ứng dụng.

Trong TASCO DLK, mở **Giám định từ xa**, bấm biểu tượng chuông và cấp quyền iOS. Bấm lại để tắt cho iPhone đó. Khi đăng xuất, app hủy đăng ký trên iPhone, đồng thời thu hồi liên kết máy chủ khi có mạng. Thiết bị không xác nhận đăng ký lại trong 30 ngày sẽ không nhận thông báo; app tự làm mới khi mở và có phiên Firebase. Việc nhận thông báo phụ thuộc quyền trong iOS và kết nối Apple.

## Chuẩn bị Apple và Firebase (một lần)

1. Trong [Apple Developer Identifiers](https://developer.apple.com/account/resources/identifiers/list), bật Push Notifications cho App ID khớp giá trị appId trong capacitor.config.json. Dùng bản TestFlight ký bằng tài khoản có quyền Push Notifications. Script không bật khả năng này cho bản IPA miễn phí ký bằng Personal Team. Với bản IPA ký có quyền push, máy chủ và profile phải dùng cùng môi trường APNs; luồng được chuẩn bị ở đây ưu tiên TestFlight production.
2. Tạo [khóa APNs](https://developer.apple.com/account/resources/authkeys/list) cho App ID / nhóm được phép. Khóa này khác với khóa App Store Connect dùng tải bản TestFlight. Lưu tệp .p8 ở nơi an toàn; không dán vào chat, tài liệu chia sẻ hoặc commit vào GitHub.
3. Xác minh project Firebase **doi-chieu-gara**, instance **doi-chieu-gara-default-rtdb**, vùng **asia-southeast1**. Tài khoản triển khai cần quyền Firebase Functions/Secret Manager; tài khoản chạy function cần đọc Firebase Auth để kiểm tra phiên và đọc/ghi các nhánh RTDB dùng bên dưới. Kiểm tra gói thanh toán và giới hạn trước khi triển khai Cloud Functions.
4. Thêm hai nhánh bên dưới cạnh các nhánh khác trong Firebase Realtime Database Rules đang chạy. Giữ nguyên các luật hiện có; không ghi đè toàn bộ file. Không được có luật cấp quyền rộng ở gốc làm lộ các nhánh này.

       "privateCasePushDevices": {".read": false, ".write": false, ".indexOn": ["uid"]},
       "privateCasePushEvents": {".read": false, ".write": false}

5. Tạo Firebase Secret Manager secret **TASCO_CASE_APNS** gồm JSON với teamId, keyId, bundleId, privateKey (nội dung PEM của tệp .p8; bảo toàn xuống dòng) và environment là production. Dùng giao diện Secret Manager hoặc lệnh nhập secret tương tác; không truyền nội dung khóa trong đối số dòng lệnh hoặc log. Cấp cho function riêng quyền đọc secret đó. Từ gốc repo, triển khai đúng hai chức năng:

       firebase deploy --only functions:tasco-case-push --config firebase.case-push.json --project doi-chieu-gara

   Tài khoản trình duyệt không được đọc danh sách thiết bị; endpoint đăng ký xác minh Firebase ID token. Tắt/đăng xuất dùng khóa thu hồi ngẫu nhiên riêng của máy. Không lưu mã của máy trong nhánh cases.
6. Sau khi máy chủ chạy và app đã có quyền ký Push Notifications, đặt GitHub Actions repository variable **TASCO_CASE_PUSH_ENABLED=1**, chạy workflow **iOS TestFlight**, cài bản mới rồi bật chuông. Nếu chưa đặt biến, workflow TestFlight không thêm quyền push và nút không xuất hiện trên bản đang dùng. GitHub Pages chỉ cập nhật giao diện web, không thêm quyền native cho bản cài cũ.

## Kiểm tra trước khi dùng hồ sơ thật

- Trong hồ sơ mẫu, dùng tài khoản A tạo hồ sơ và tài khoản B không phải chủ. Bật thông báo trên iPhone của A và B. Đóng hoặc đưa TASCO về nền rồi cho Garage gửi ảnh bằng liên kết hồ sơ mẫu. A nhận thông báo chung, B không nhận. Trả lại hồ sơ và kiểm tra lần nữa.
- Kiểm tra chạm thông báo trong trạng thái khóa: chỉ mở mục Giám định từ xa sau khi ứng dụng mở khóa, không chứa dữ liệu hồ sơ. Tắt chuông hoặc đăng xuất A và xác nhận thay đổi tiếp theo không còn báo cho máy đã hủy.
- Kiểm tra khóa/quyền và bundle ID nếu máy không đăng ký được. Chạy thử production/APNs chỉ sau khi đã có bản ký thật và thiết bị thật. Bộ kiểm thử local dùng mô phỏng, không gửi thông báo Apple hoặc chạm dữ liệu thật.

[Capacitor Push Notifications](https://capacitorjs.com/docs/v8/apis/push-notifications) · [Thiết lập khóa APNs](https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns) · [Sự kiện RTDB](https://firebase.google.com/docs/functions/database-events)
