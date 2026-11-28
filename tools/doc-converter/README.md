# Máy chuyển biểu mẫu Office → PDF (Windows)

Giúp app xem được biểu mẫu **.doc / .xls / .ppt cũ** (và .docx khi trình xem trong app dựng lỗi) như Office:
app gửi file sang máy tính của bạn, LibreOffice chuyển thành PDF, app nhận PDF và xem có phân trang.
Dùng chung máy Tailscale với Antigravity; không cần mở cổng ra Internet.

## Cách nhanh nhất: dán một lệnh

Mở PowerShell (không cần chạy quyền quản trị; nếu hiện hộp thoại xin quyền thì bấm Yes) rồi dán:

```powershell
irm https://raw.githubusercontent.com/huyho711997-lgtm/tra-cuu-phu-tung/main/tools/doc-converter/cai-dat.ps1 | iex
```
Script tự cài LibreOffice và Node.js (nếu thiếu), tải `server.js` về `C:\tasco-doc-converter`, đăng ký tự chạy khi mở máy,
chạy `tailscale serve` và kiểm tra `/health`. Chạy lại lệnh này bất cứ lúc nào để cập nhật.
Nếu hiện dòng `LOI: ...` thì gửi nguyên dòng đó để được sửa tiếp. Các bước thủ công bên dưới chỉ dùng khi script không chạy được.

## Cài thủ công (PowerShell)

```powershell
winget install TheDocumentFoundation.LibreOffice
winget install OpenJS.NodeJS.LTS
```
Đóng PowerShell, mở lại, rồi:

```powershell
mkdir C:\tasco-doc-converter
cd C:\tasco-doc-converter
# tải server.js (hoặc chép file này từ thư mục tools/doc-converter của repo nếu repo là riêng tư)
curl.exe -L -o server.js https://raw.githubusercontent.com/huyho711997-lgtm/tra-cuu-phu-tung/main/tools/doc-converter/server.js
node server.js
```
Thấy dòng `LibreOffice: C:\Program Files\LibreOffice\program\soffice.exe` là đã nhận LibreOffice.

## Mở cho điện thoại (Tailscale, một lần)

Mở thêm một cửa sổ PowerShell:
```powershell
tailscale serve --bg --https=8443 http://127.0.0.1:8788
tailscale serve status
```
Kiểm tra: trên iPhone (bật Tailscale) mở Safari tới
`https://<tên-máy>.<tên-mạng>.ts.net:8443/health` → phải hiện `{"ok":true,...}`.
(`<tên-máy>.<tên-mạng>.ts.net` là đúng địa chỉ bạn đã nhập ở nút mô hình Antigravity; app tự dùng cùng tên máy, cổng 8443.)

## Tự chạy khi mở máy

```powershell
schtasks /Create /TN "TascoDocConverter" /SC ONLOGON /RL LIMITED /F /TR "\"C:\Program Files\nodejs\node.exe\" C:\tasco-doc-converter\server.js"
```
Gỡ: `schtasks /Delete /TN "TascoDocConverter" /F`

## Cách hoạt động và giới hạn

- Chỉ nghe ở `127.0.0.1:8788`; Tailscale đưa ra `https://…:8443` trong mạng riêng của bạn.
- Chỉ nhận tệp Office hợp lệ (kiểm tra đầu tệp), tối đa 40 MB, chuyển lần lượt từng tệp, tối đa 120 giây mỗi tệp.
- Lưu 40 PDF gần nhất trong thư mục tạm → mở lại cùng biểu mẫu gần như tức thì.
- Chỉ cho phép gọi từ `https://huyho711997-lgtm.github.io` và app Capacitor. Muốn thêm: biến môi trường `ALLOWED_ORIGINS`.
- Biến tuỳ chọn: `PORT`, `MAX_MB`, `TIMEOUT_SEC`, `SOFFICE` (đường dẫn soffice.exe nếu cài chỗ khác).
- Máy tính tắt, ngủ hoặc không bật Tailscale thì app tự quay về chế độ xem cơ bản như trước.
- Dịch vụ không có mật khẩu: bảo vệ bằng mạng Tailscale riêng. Không đưa cổng này ra Internet công cộng (đừng dùng `tailscale funnel`).
