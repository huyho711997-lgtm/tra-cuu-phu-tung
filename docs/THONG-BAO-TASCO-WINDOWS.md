# TASCO: thông báo hồ sơ qua Windows trên Firebase Spark
Thử với **một tài khoản giám định**; đăng nhập cùng tài khoản Firebase trong Giám định từ xa trên iPhone và trong cấu hình bộ gửi trên Windows. Bộ gửi riêng, không cài đè OCR, không mở cổng mạng vào Windows, không cần Cloud Functions hay nâng gói. Nếu Windows không chạy hoặc mất mạng, sẽ không có báo ngay; khi kết nối lại dùng ảnh chụp trạng thái mới làm mốc, không gửi bù hàng loạt.

## Đầu triển khai
1. Quản trị viên đọc và sao lưu **rules đang chạy** của Realtime Database `doi-chieu-gara`. Chỉ ghép nút `caseWebPushWindows` bên trong `rules` từ [rules.fragment.json](../server/case-web-push/windows/rules.fragment.json), **không dán đè toàn bộ rules**. Kiểm tra trên Rules Playground hoặc Emulator: tài khoản khác và chưa đăng nhập không đọc/ghi được nhánh thử; không có quyền cấp cha mở rộng quyền. Thêm chỉ mục `nguoiTao/uid` vào `rules.cases['.indexOn']` (giữ các chỉ mục có sẵn). Rà lại quyền ghi `cases/{id}/nguoiTao` và trạng thái trước khi bật nhận từ hồ sơ thật. Nếu hiện có tài khoản không phải chủ có thể đổi người tạo, chưa chạy thật. [Điều kiện giữ nguyên UID chủ hồ sơ](../server/case-web-push/windows/owner.validation.txt) là bản đề xuất để kiểm thử, không tự áp vào dữ liệu đang chạy.
2. Trên máy Windows trung gian, dùng bản mới của repo, mở PowerShell ở thư mục repo:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\server\case-web-push\windows\install.ps1
   ```
   Cần Node.js 22+. Nhập email và mật khẩu **tài khoản giám định Firebase** trong PowerShell tại máy (không phải mật khẩu Google trừ khi trùng; không gửi vào chat). Cấu hình và bí mật Web Push được mã hóa DPAPI gắn với tài khoản Windows hiện tại ở LocalAppData, không nằm trong repo. Trình cài đăng ký tác vụ tự chạy khi **tài khoản Windows này đăng nhập**; không đổi đăng nhập tự động hay chính sách ngủ. Không chạy cả tác vụ và cửa sổ Node thường trực cùng lúc.
3. Trên iPhone, mở TASCO web từ biểu tượng Màn hình chính → Giám định từ xa. Khi Windows đang chạy và ghép đúng tài khoản, chuông chuyển từ “Thử thông báo” sang “Bật thông báo hồ sơ”. Bấm để cấp quyền. Nếu vừa cài, đóng mở lại TASCO web để nạp bản mới.
4. Trên Windows, gửi mẫu qua mạng (không chỉnh hồ sơ):
   ```powershell
   node .\server\case-web-push\windows\run.cjs --test
   ```
   Dòng “Dịch vụ Push đã nhận…” mới xác nhận Apple nhận yêu cầu; nhìn trên màn hình khóa iPhone xác nhận hiển thị. Sau đó dùng **hồ sơ giả** của tài khoản thử kiểm tra: Chờ garage → Đã gửi; trả lại; sửa nội dung không đổi trạng thái; hồ sơ người khác; tắt chuông/đăng xuất. Thông báo thật hiển thị biển số và tên gara theo yêu cầu; không chứa tên khách, số điện thoại, mã hồ sơ hay đường dẫn truy cập hồ sơ. Bấm vào mở danh sách Giám định từ xa. Người dùng iPhone có thể giới hạn bản xem trước khi khóa máy. Mẫu thử qua mạng dùng dữ liệu giả và ghi rõ Bản thử.

Bộ gửi chỉ đăng ký theo dõi 60 hồ sơ mới nhất của tài khoản thử, xác minh lại đúng UID người tạo và trạng thái trước khi gửi. Chỉ gửi thay đổi quan sát được trong lúc theo dõi; không báo lần tải đầu, kết nối lại, hoặc tạo hồ sơ mới. Hết 90 ngày, tắt/bật lại chuông nếu cần đăng ký lại. Khi báo chính thức, theo dõi quota Spark (bộ gửi dùng kết nối theo dõi thường trực), không nâng gói tự động.

## Dừng thử
Trên Windows:
```powershell
Stop-ScheduledTask -TaskName 'TASCO Web Push (Spark)'
Unregister-ScheduledTask -TaskName 'TASCO Web Push (Spark)' -Confirm:$false
node .\server\case-web-push\windows\run.cjs --disable
```
Nếu chạy thủ công thì Ctrl+C trước. Gỡ cặp thiết bị bằng chuông; `--disable` chỉ xóa cấu hình và đăng ký của chính tài khoản thử, không chạm hồ sơ hoặc OCR.

## Thiết lập từ xa, không nhập mật khẩu cá nhân
Nếu Windows đã có tài khoản dịch vụ Firebase cho OCR, quản trị viên có thể dùng lại **tài khoản gửi** này trên cùng Windows và gắn với **một tài khoản nhận đã xác minh**. Không dùng tài khoản dịch vụ đó làm người nhận; không đưa UID thực hoặc bí mật vào Git.

- `node server/case-web-push/windows/build-rules.cjs <rules-backup.json> <UID-gui> <UID-nhan>` tạo bản dự thảo để so sánh với rules đang chạy. Nó thêm chỉ mục/điều kiện giữ UID và chỉ cấp cho tài khoản gửi quyền đọc danh sách thiết bị, đọc/cập nhật cấu hình nhận của UID đã chọn. Nó không cấp quyền đăng ký thiết bị thay người dùng, không chỉnh quyền OCR hiện có, và không tự đăng rules.
- Chạy `setup.ps1 -UseOcr -SenderUid <UID-gui> -RecipientUid <UID-nhan>` tại máy; biến DPAPI chỉ lưu liên kết tài khoản và khóa Web Push. Bộ gửi đọc tài khoản dịch vụ từ cấu hình OCR cục bộ khi chạy; không sao chép mật khẩu. `run.cjs --check` xác nhận đăng nhập và đọc cấu hình/đăng ký, không gửi tin. Sau đó dùng `install.ps1 -SkipSetup` để cài tác vụ.
- Khi dừng, chạy `--disable` sau khi tắt tác vụ. Ở chế độ này nó chỉ gỡ cấu hình nhận; mỗi người dùng tự thu hồi đăng ký thiết bị trong TASCO web. Có thể thu hồi thêm quyền tài khoản gửi ở Firebase Rules.

## Thiết lập loại thông báo
**Tài khoản → Quản lý hệ thống → Thông báo** chỉnh cho tài khoản Firebase đang dùng trong Giám định từ xa, không thay cho người dùng khác. Hai mục trạng thái hồ sơ mặc định bật như trước; mục đủ ảnh và AI đọc giấy tờ mặc định tắt. Mục ảnh chỉ báo khi tất cả hạng mục chuyển từ thiếu sang có ảnh; không báo mỗi lần tải ảnh. AI chỉ báo khi có kết quả đầy đủ mới, không gửi lại lịch sử sau khi khởi động. Giữ chuông trên iPhone để nhận các loại đã chọn.

Nếu cập nhật một lần triển khai Windows đã có, chỉ ghép `preferences` từ rules fragment vào `caseWebPushWindows/$uid` hiện tại. Sao chép chính xác quyền `.read` đã giới hạn người gửi từ `devices` vào `preferences`; giữ nguyên các nhánh và quyền khác. Không cấp cho tài khoản gửi quyền sửa thiết lập.

Tên mặc định của web app trên Màn hình chính là **Giám định từ xa**. iOS dùng tên người dùng đặt khi thêm biểu tượng cho dòng nguồn thông báo. Với biểu tượng cũ, thêm biểu tượng mới từ Safari, giữ tên Giám định từ xa, đăng nhập và bật chuông trên biểu tượng mới. Tắt chuông trong biểu tượng cũ khi biểu tượng mới đã hoạt động để tránh báo hai lần.

## Thông báo đồng bộ hồ sơ TPAX
Cùng bộ gửi trên, chạy song song, kiểm tra mỗi 3 phút tình trạng đồng bộ hồ sơ TPAX (extension trên máy trung gian đẩy lên Supabase) và gửi cho cùng tài khoản nhận:
- **Đồng bộ TPAX bị lỗi**: extension báo lỗi và đã hơn 12 phút không có lần thành công (một lần lỗi rồi tự hết thì không báo).
- **Đồng bộ TPAX đã dừng**: không lỗi nhưng hơn 30 phút không có dữ liệu mới (Brave/extension tắt, mất phiên TPAX...).
- **Đồng bộ TPAX đã chạy lại**: khi trở lại bình thường. Thẻ này thay luôn thông báo lỗi trên màn hình khoá.

Chỉ báo khi chuyển trạng thái; trạng thái đã báo lưu ở `%LOCALAPPDATA%\TASCO-WebPush\tpax-sync-state.json` nên khởi động lại không báo lại. Thông báo không chứa biển số hay dữ liệu hồ sơ, chỉ có giờ cập nhật được gần nhất. Bấm vào mở thẳng màn Hồ sơ TPAX (chỉ admin). Luôn bật, không có công tắc trong Cài đặt thông báo.

Cần một lần:
1. Chạy migration `supabase/migrations/20261221090000_tpax_sync_health.sql` (SQL Editor của dự án Supabase). Hàm `tpax_sync_health()` chỉ trả giờ chạy, giờ thành công và cờ có lỗi, không trả nội dung lỗi hay hồ sơ; bộ gửi gọi bằng khoá công khai anon.
2. Cập nhật repo trên máy trung gian rồi khởi động lại tác vụ `TASCO Web Push (Spark)`. `node .\server\case-web-push\windows\run.cjs --check` in thêm dòng tình trạng đồng bộ TPAX; `--test-tpax` gửi một mẫu "Đồng bộ TPAX bị lỗi" để xem trên iPhone.
3. (Tuỳ chọn, để thông báo cũng hiện trong chuông Trang chủ) thêm 3 giá trị `tpax_error`, `tpax_stale`, `tpax_ok` vào điều kiện `kind` của nhánh `caseNoticeInbox` trong Firebase Rules (bản mới của `inbox-rules.cjs` đã có). Chưa thêm thì thông báo đẩy vẫn đến, chỉ không lưu vào chuông.

Giới hạn: bộ gửi chạy trên chính máy trung gian, nên nếu cả máy tắt hoặc mất mạng thì không có ai gửi báo "đã dừng".
