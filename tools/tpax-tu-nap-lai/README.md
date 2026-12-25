# Extension tự nạp lại (từ 1.35.134)

`tu-nap-lai.js` đặt trong thư mục extension trên máy trung gian, nạp bằng `importScripts` trong `background.js`.
Mỗi phút so `manifest.json` trên đĩa với bản đang chạy; bản mới hơn hai lượt liền, đủ file và không có lệnh đang chạy
(`self.tpaxJobsBusy` trong `kho-gia-cloud.js`) thì `chrome.runtime.reload()` rồi F5 các tab claim.tpax.vn.

Khi sửa extension: `node --check` mọi file trước, ghi `manifest.json` (tăng `version`) SAU CÙNG.
Bản có lỗi cú pháp sẽ được nạp tự động và phải sửa tại máy.
