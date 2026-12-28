# Đọc hộp thư đến cho Trợ lý thư (lệnh `mail_inbox`, b382)

App đã có trình xem thư đã gửi và phần **Phản hồi** ghép theo chuỗi dưới mỗi thư. Phần phản hồi chỉ có dữ liệu khi
extension trên máy trung gian đọc được hộp thư đến của `huy.hq@tpax.vn`. Đặc tả này dành cho phiên Claude Code chạy
trên máy trung gian (DESKTOP-C297LUE, thư mục `D:\TPAX-Tro-ly-extension-v1.35.72`).

## Đã làm (28/12/2026, extension 1.35.173): `extension\mail-inbox.js`
- Đọc qua giao diện Outlook web trong một cửa sổ riêng (tab ẩn thì danh sách thư không dựng), tìm, mở tối đa 2 chuỗi thư mỗi thư đã gửi, xong đóng cửa sổ.
- OPES không trả lời vào chuỗi: nhân viên `@opes.com.vn` gửi thư mới "Thông tin tra cứu Biển số xe <biển số>". Ghép theo biển số, tên miền người gửi và giờ sau giờ gửi.
- Mở thư thì Outlook đánh dấu đã đọc (khác yêu cầu "không đánh dấu đã đọc" bên dưới).
- `kho-gia-cloud.js`: lệnh này ghi `result` đầy đủ, không qua `finish` (bị cắt 500 ký tự). Kết quả có thêm `diag` để chẩn đoán.
- Chưa làm: `message_id` cho `mail_send` (mail2), tên tệp đính kèm.

## Hiện trạng (28/12/2026)
- App chỉ gửi lệnh `mail_send` (`changes = {to, subject, body}`, `to` cách nhau bằng `; `).
- Extension 1.35.158 gửi được thư, ghi `result = {"v":"mail1"}`. Chưa ghi Message-ID của thư đã gửi, chưa có lệnh đọc thư đến.
- RLS `tpax_jobs_mail_owner`: mọi lệnh `mail_%` chỉ tài khoản chủ hộp thư (uid `2231f2f8-…`) đọc/ghi được. Lệnh mới
  `mail_inbox` tự nằm trong luật này, không cần thêm luật.

## Việc cần làm trên extension (bản 1.35.159 trở lên)
App chỉ gửi `mail_inbox` khi máy trung gian báo phiên bản `>= 1.35.159` (`checkRelay(159)`), nên phải tăng
`manifest.json` lên ít nhất 1.35.159 trong cùng lần sửa. **Không đụng `gia-han-phien.js` và dòng đăng ký của nó trong manifest.**

### 1. Lệnh mới `mail_inbox` (chỉ đọc)
App ghi:
```json
{"kind":"mail_inbox","so_hs":"","changes":{
  "since":"2026-11-28T00:00:00.000Z",
  "sent":[{"job":"<uuid lệnh mail_send>","to":"a@b.vn; c@d.vn","subject":"…","at":"ISO","message_id":"<…>|''"}]
}}
```
Extension đọc hộp thư đến **bằng đúng kênh đang dùng để gửi `mail_send`** (cùng phiên webmail/Outlook Web, hoặc IMAP nếu
`mail_send` đang dùng SMTP với cùng tài khoản). Không lưu thêm mật khẩu mới vào mã hay vào Supabase.

- Lấy thư trong Hộp thư đến (Inbox) có ngày nhận `>= since`, tối đa 100 thư, mới nhất trước.
- Chỉ giữ thư có liên quan tới `sent`: (a) `In-Reply-To`/`References` chứa `message_id` của một thư đã gửi, hoặc
  (b) tiêu đề sau khi bỏ tiền tố `RE:`, `TL:`, `Trả lời:`, `FW:`… trùng tiêu đề thư đã gửi **và** người gửi nằm trong `to`
  của thư đó **và** nhận sau giờ gửi. Ghép được thì ghi `sent_job` = `job` tương ứng.
- Thư tự động trả lời (OPES `claimxcg@opes.com.vn`) cũng tính là phản hồi nếu khớp (b).

Ghi kết quả vào `result` (text JSON), `status = 'done'`, `done_at = now()`:
```json
{"v":"inbox1","checked_at":"ISO","messages":[{
  "id":"<id ổn định của thư trên máy chủ thư>",
  "message_id":"<Message-ID>","in_reply_to":"<…>","references":"<…> <…>",
  "sent_job":"<uuid mail_send>|null",
  "from":"Tên <a@b.vn>","from_name":"Tên","to":"huy.hq@tpax.vn",
  "subject":"RE: …","date":"ISO",
  "body":"nội dung dạng chữ thuần, bỏ phần trích dẫn thư cũ, tối đa 4000 ký tự",
  "attachments":[{"name":"anh.jpg","size":20480,"mime":"image/jpeg"}]
}]}
```
- `links`: mảng URL `https` lấy từ `href` trong HTML của thư, **trước khi** đổi sang chữ thuần (tối đa 10). Chỉ ghi lại URL,
  **không mở, không tải** (link ảnh của OPES bị Cloudflare chặn truy cập tự động; người dùng tự bấm mở trên app).
- `body` là chữ thuần (bỏ HTML, bỏ khối trích dẫn "Vào … đã viết:", "From: … Sent: …"). Không chép tệp đính kèm, chỉ ghi tên/kích thước.
- Tổng `result` nên dưới 200 KB; quá thì cắt bớt thư cũ nhất.
- Lỗi (chưa đăng nhập hộp thư, máy chủ thư từ chối…): `status = 'error'`, `result` = một câu tiếng Việt dễ hiểu.
- Lệnh chỉ đọc: **không** đánh dấu đã đọc, không xoá, không chuyển thư, không trả lời.

### 2. Bổ sung cho `mail_send` (nên làm cùng lúc)
Sau khi gửi xong, ghi `result = {"v":"mail2","message_id":"<Message-ID của thư vừa gửi>"}` để `mail_inbox` ghép phản hồi
chắc chắn theo `In-Reply-To`, không phụ thuộc tiêu đề. App vẫn đọc được `{"v":"mail1"}` của các thư cũ.

## Cơ sở dữ liệu
Cần thêm `'mail_inbox'` vào ràng buộc `tpax_jobs_kind_check` (dự án Supabase của app `yxwmcpoklxpzlikxojez`), xem
`supabase/migrations/20261228040000_tpax_jobs_kind_mail_inbox.sql`. Đọc lại ràng buộc thật trước khi áp vì các phiên khác
cũng thêm loại lệnh mới.

## Phía app (đã làm ở b382)
- `tasco-tpax-mail.js`: `inboxStore` (đọc 6 lệnh `mail_inbox` gần nhất, gửi lệnh mới, chờ 2,5 giây/lần),
  `repliesFor` (ghép theo `sent_job` → Message-ID → tiêu đề + người gửi), `viewSent` (trình xem thư đã gửi).
- Mở tab Đã gửi hoặc mở một thư: tự gửi `mail_inbox` nếu lần đọc gần nhất đã quá 10 phút. Nút **Kiểm tra phản hồi** đọc ngay.
- Lệnh `mail_inbox` treo quá 3 phút: app báo máy trung gian chưa đọc được hộp thư đến.

## Thử
1. Gửi một thư thử tới địa chỉ cá nhân từ tab Soạn thư, trả lời thư đó từ hộp thư cá nhân.
2. Trên app: Hộp thư → Đã gửi → bấm thư → **Kiểm tra phản hồi**. Phản hồi hiện dưới thư, số phản hồi hiện ở danh sách.
