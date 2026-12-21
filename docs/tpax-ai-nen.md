# AI đọc hồ sơ TPAX chạy nền trên máy trung gian (b103)

Bấm **Đọc & phân loại ảnh trên Drive** ở tab Bổ sung là app giao các ảnh cần đọc cho máy trung gian, rồi bạn có thể thoát app.
Máy trung gian đọc xong thì gửi thông báo đẩy (kèm biển số và số ảnh đọc được / lỗi). Bấm vào thông báo là mở đúng hồ sơ,
kết quả hiện ngay vì app dùng lại kết quả đã lưu, không gọi AI lần nữa.

## Cách chạy
1. App (tasco-tpax-claims.js) ghi lượt đọc vào Firebase `caseWebPushWindows/<UID chủ>/tpaxAi/<mã lượt>`:
   số hồ sơ, biển số, danh sách ảnh Drive cần đọc, mô hình AI bạn đã chọn, câu lệnh đọc giấy tờ (giống hệt khi app tự đọc),
   và phiên đăng nhập Supabase của app (sống tối đa 1 giờ, máy trung gian xoá ngay khi đọc xong).
2. Bộ gửi TASCO Web Push (`server/case-web-push/windows/run.cjs`, tác vụ "TASCO Web Push (Spark)") kiểm tra hàng chờ mỗi 5 giây.
   Với mỗi ảnh: tải từ Drive qua hàm `tasco-drive` → thu nhỏ còn 2200px bằng System.Drawing của Windows → gọi Antigravity
   (CLIProxyAPI `127.0.0.1:18317`, khoá đọc từ `%LOCALAPPDATA%\codex-antigravity-bridge\config.yaml`) → lưu vào Supabase `tpax_ai_seen`.
   Các bước đọc giống app: đọc → (không có thông tin) nhận dạng loại giấy tờ → (đăng kiểm thiếu ngày) đọc riêng 2 ngày. Ảnh lỗi thử lại 1 lần.
3. Xong: ghi trạng thái, gửi thông báo đẩy, lưu một dòng vào chuông thông báo.
4. App mở lại hồ sơ: thấy lượt đã xong thì gộp kết quả và hiện đề xuất để bạn duyệt như cũ.

Khi máy trung gian không sẵn sàng (bộ gửi tắt, chưa thêm luật Firebase, mô hình không phải Antigravity, không ghi dấu "đã nhận" sau 20 giây (b107),
hoặc báo lỗi ngay từ đầu), app tự đọc như trước và ghi lý do dưới nút đọc. Lúc đó cần giữ app mở.

## Việc cần làm một lần
1. **Firebase Rules**: thêm nút `tpaxAi` vào trong `caseWebPushWindows/$uid` (cạnh `config`, `devices`, `preferences`),
   và thêm `|| newData.val() === 'tpax_ai'` vào luật `kind` của `caseNoticeInbox` (để chuông lưu được loại thông báo mới).
   Cách nhanh: xuất luật hiện tại ra `rules.json`, rồi trên máy có repo chạy
   `node server/case-web-push/windows/tpax-ai-rules.cjs rules.json <UID bộ gửi> <UID chủ> > rules.new.json`
   và dán `rules.new.json` vào Firebase Console. Hai UID là cặp đang dùng trong luật `caseWebPushWindows` hiện có.
2. **Máy trung gian**: `git pull` trong thư mục repo `tra-cuu-phu-tung`, rồi khởi động lại tác vụ "TASCO Web Push (Spark)".
   Kiểm tra: `node .\server\case-web-push\windows\run.cjs --check` phải có dòng "Đọc được hàng chờ AI…" và "Đọc được khoá CLIProxyAPI…".
   Xem thử thông báo trên iPhone: `node .\server\case-web-push\windows\run.cjs --test-tpax-ai`.

Không cần cài thêm gói npm, không đổi Supabase.

## An toàn
- Chỉ bộ gửi đúng cặp UID đọc được lượt đọc; mọi trường bị kiểm tra kiểu và độ dài; bộ gửi chỉ được ghi trạng thái và xoá phiên đăng nhập kèm theo.
- Thông báo đẩy không mang số hồ sơ, chỉ mang mã lượt; app tra số hồ sơ trong Firebase sau khi mở.
- Khoá CLIProxyAPI không rời máy trung gian. Lượt quá 50 phút chưa chạy thì không dùng phiên đăng nhập nữa, báo bạn mở app chạy lại.

## Khi app tự đọc trên điện thoại (b104)
Máy trung gian chưa sẵn sàng thì dưới nút đọc ghi rõ "Máy trung gian chưa sẵn sàng: <lý do>", app tự đọc và cần giữ app mở.
Lỡ thoát app giữa chừng: iPhone tạm dừng app, ảnh đang đọc không bị báo lỗi mà nằm chờ "mở lại app sẽ đọc tiếp".
Mở lại app là đọc tiếp. Nếu iPhone đã tắt hẳn app, mở lại hồ sơ đó là app tự đọc tiếp ảnh chưa xong, ảnh đã đọc lấy lại từ kết quả đã lưu.

## b106: app tự đọc cũng có thông báo đẩy + dòng trong chuông

Trước b106, chỉ lượt đọc chạy trên máy trung gian mới có thông báo đẩy và dòng trong chuông. Lượt app tự đọc trên điện thoại
(máy trung gian chưa sẵn sàng, hoặc mô hình không phải Antigravity) chỉ có thẻ báo trong app.

Nay khi app tự đọc xong, app giao cho máy trung gian một **lượt báo** trong `tpaxAi` (model `tasco-notice`, không kèm phiên
đăng nhập, `prompts.cls` dạng `read=..;total=..;fail=..;err=..`). Bộ gửi không tải ảnh, không gọi AI: chỉ ghi `state` xong,
gửi thông báo đẩy và ghi dòng `tpax_ai` vào chuông, giống "Hoàn thành giám định từ xa". Lượt báo quá 15 phút thì không bắn.
Không cần đổi Firebase Rules. Bộ gửi tắt (nhịp tim cũ hơn 5 phút) thì app báo trong app như cũ.

Công tắc riêng trong Cài đặt thông báo cần thêm `tpax_ai` vào `preferences` (Rules hiện chỉ cho 4 công tắc), nên chưa làm.

## b107: máy trung gian không nhận lượt thì app tự đọc ngay

Bộ gửi bản cũ (chưa `git pull` hoặc chưa khởi động lại) vẫn ghi nhịp tim nhưng không có bộ đọc nền, nên lượt đọc đứng mãi ở
"Chờ máy trung gian". Từ b107:
- Bộ gửi bản mới thấy lượt là ghi ngay dấu **đã nhận** (`state` `st:'run'` chưa có `items`), kể cả khi đang đọc lượt khác.
- App chờ dấu này song song với bước kiểm tra TPAX. Quá 20 giây (tính từ lúc giao, nên mở lại app sau khi thoát cũng biết ngay)
  mà chưa có dấu thì app xoá lượt, ghi rõ "Máy trung gian không nhận lượt đọc…" và tự đọc trên điện thoại.
- App nhớ 10 phút rằng máy trung gian không nhận, các lần bấm sau tự đọc luôn, không chờ lại.
- Chỉ khi đã có dấu nhận, app mới báo "có thể thoát app".

Trên máy trung gian (thư mục repo): `git pull`, khởi động lại tác vụ "TASCO Web Push (Spark)", chạy
`node .\server\case-web-push\windows\run.cjs --check`.

## Lượt đẩy lên TPAX (b128)

App đẩy hồ sơ giám định từ xa lên TPAX theo kiểu đẩy ngầm: tải ảnh lên kho tạm rồi giao hết lệnh vào `tpax_jobs`, extension trên máy trung gian làm lần lượt. App giao thêm một lượt `model: "tasco-push"` vào `caseWebPushWindows/<chủ>/tpaxAi/<mã lượt>` (files = mã các lệnh `tpax_jobs`, kèm phiên đăng nhập app). Bộ gửi bản mới theo dõi các lệnh đó và gửi thông báo "Đã đẩy xong lên TPAX". Lượt này để `prompts.cls` trống nên bộ gửi bản cũ bỏ qua. Không cần thêm luật Firebase. Cần cập nhật thư mục bộ gửi trên máy trung gian rồi khởi động lại tác vụ TASCO Web Push.
