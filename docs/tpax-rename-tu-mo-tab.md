# Đổi tên hạng mục: lệnh `tt_edit` rename phải tự mở tab Hồ sơ giám định (b426)

## Lỗi thực tế 29/12/2026

Hồ sơ TPAX/XCG-01/2026/0010317 (48A22178), tab Tổn thất, bấm bút chì đổi tên hạng mục.
App báo "Trang TPAX chưa nạp chức năng đổi tên." Hai lệnh `tt_edit` (`changes.rename.dry=false`) lúc 05:42:49 và 05:43:19 UTC
đều `error` với đúng câu này. Ngay trước đó (05:42:38) lệnh `tt_photo` tạo hạng mục "Cản trước giữa" trên cùng hồ sơ chạy xong.
Ngày 23/12 đổi tên trên cùng hồ sơ vẫn chạy được ("Đã đổi tên, xác nhận đủ 8/8 ảnh").

## Nguyên nhân

- `jobRenameInTab` (extension 1.35.106/107, `kho-gia-cloud.js`) chạy trong `world:'MAIN'` của tab claim.tpax.vn và cần các biến của trang
  `_service.getDetail/getCategories/classifyCategoriesDamage`, `_commonService.layDanhSachFilePaging`, `CONSTANT_PM`, `objDanhMuc.hang_muc_xe`.
  TPAX chỉ nạp các biến này khi tab đang ở **màn Hồ sơ giám định** của một hồ sơ. Thiếu thì trả `status:'unavailable'` với câu trên.
- Nhánh đổi tên chỉ thử `tabs.slice(0,3)` đang mở; tất cả `unavailable` thì báo lỗi. **Không tự mở tab.**
- Từ 1.35.115, `tt_photo` tự mở tab Hồ sơ giám định (đánh dấu `sessionStorage.kgcTtTab`) và **tự đóng** khi hết lệnh `tt_photo`.
  Trước đó tab tự mở còn để lại nên đổi tên "ăn may" chạy được. Bây giờ thêm hạng mục xong là tab đóng, đổi tên ngay sau đó không còn tab nào có hàm.
- Lỗi xảy ra **trước khi ghi**: TPAX không nhận gì, app trả tên cũ.

## Phần app (b426, đã sửa)

`ttRenameMsg` đổi câu lỗi thành hướng dẫn rõ ("Chưa đổi tên, TPAX chưa ghi gì nên tên vẫn như cũ. Máy trung gian đang không mở màn Hồ sơ
giám định của hồ sơ … Mở màn đó trên claim.tpax.vn ở máy trung gian rồi đổi tên lại."), giữ thông báo 9 giây (`tpToast(t,ms)`).
Không đổi lệnh, không tự gửi lại.

## Phần extension cần sửa (máy trung gian DESKTOP-C297LUE)

Lời giao cho phiên Claude Code trên máy trung gian:

> Trong extension TPAX (`kho-gia-cloud.js`), nhánh xử lý `job.kind==='tt_edit' && job.changes?.rename` hiện chỉ chạy `jobRenameInTab`
> trên tối đa 3 tab đang mở và báo lỗi nếu tất cả trả `unavailable`. Sửa như sau:
>
> 1. Thử các tab đang mở như cũ. Nếu mọi tab trả `status:'unavailable'` (và **chỉ** trường hợp này), dùng lại đúng hàm mà lệnh `tt_photo`
>    `create=true` đang dùng để tự mở hồ sơ `job.so_hs` ở màn Hồ sơ giám định (đánh dấu `sessionStorage.kgcTtTab` như 1.35.115),
>    chờ tới khi các biến `_service.classifyCategoriesDamage`, `_commonService.layDanhSachFilePaging`, `CONSTANT_PM`, `objDanhMuc.hang_muc_xe`
>    có trong trang (tối đa khoảng 30 giây), rồi chạy `jobRenameInTab(item, job.changes)` **một lần** trong tab đó.
> 2. Chỉ báo lỗi khi đã tự mở mà vẫn `unavailable`, câu lỗi: "Đã tự mở màn Hồ sơ giám định nhưng TPAX chưa nạp chức năng đổi tên. Chưa lưu."
> 3. Kết quả khác `unavailable` (done, conflict, error, `committed`) thì dừng, **không bao giờ** chạy lại đổi tên ở tab khác hay lần nữa.
>    Giữ nguyên toàn bộ kiểm tra trong `jobRenameInTab` (hồ sơ, đối tượng, trạng thái 04/05, ảnh, giá) và nhánh cập nhật ảnh/đồng bộ sau khi đổi tên (1.35.107/108).
> 4. Xong lệnh đổi tên (thành công hay lỗi) thì đóng tab tự mở theo đúng quy tắc 1.35.115: không đóng tab người dùng tự mở, không đóng tab đã chuyển sang hồ sơ khác.
>    Nếu đang có lệnh `tt_photo` hoặc `tt_edit` khác cùng `so_hs` xếp hàng ngay sau, dùng lại tab, đóng khi hết lệnh của hồ sơ đó.
> 5. Lệnh `dry:true` (kiểm tra chỉ đọc) cũng đi qua bước tự mở như trên.
> 6. Không sửa, đăng ký lại hay gỡ `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.
> 7. `node --check` mọi file JS đã sửa, `JSON.parse` manifest, tăng `version` trong `manifest.json` **sau cùng** (bản tự nạp lại từ 1.35.134 sẽ tự tải).
>    Kiểm thử mô phỏng: tab đầu `unavailable` → tự mở → đổi tên một lần; tab tự mở vẫn `unavailable` → lỗi, không ghi; kết quả `conflict` → không thử lại.

## Trong lúc chờ sửa extension

Trên máy trung gian mở hồ sơ trên claim.tpax.vn, vào màn Hồ sơ giám định (để nguyên tab đó), rồi bấm đổi tên lại trên app.
