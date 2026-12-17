# App Android (APK) cho TASCO DLK

App Android là vỏ Capacitor mở trang `mobile.html` trên GitHub Pages, giống bản iOS. Dự án Android được tạo tự động lúc build nên không lưu trong repo.

## Lấy file APK
1. Vào GitHub, tab **Actions**, chọn **Android APK**, bấm **Run workflow**.
2. Chờ khoảng 8 đến 12 phút. File `TASCO-DLK.apk` nằm ở mục **Releases**, thẻ `android-latest` (hoặc ở phần Artifacts của lần chạy).

## Cài lên điện thoại
1. Tải `TASCO-DLK.apk` về máy Android.
2. Mở file, khi máy hỏi thì cho phép cài ứng dụng từ nguồn này.
3. Bấm Cài đặt rồi mở app.

## Lưu ý
- Đây là bản debug tự ký, cài trực tiếp được, không lên Google Play.
- Cập nhật trang web chạy ngay trong app. Chỉ cần build lại APK khi đổi vỏ app hoặc plugin trong `native/package.json`.
- Tính năng đóng dấu video bằng bộ ghi native chỉ có trên iOS. Trên Android app dùng đường đóng dấu của web.
