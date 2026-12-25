# Lệnh `photos_cloud`: đưa toàn bộ ảnh hồ sơ TPAX lên Cloudinary (b130)

Mở một hồ sơ TPAX trên app, app hỏi Edge Function `tasco-tpax-cloud` xem ảnh đã có trên Cloudinary chưa. Còn thiếu ảnh nào thì
app giao **một** lệnh `photos_cloud` cho máy trung gian. Extension lấy ảnh gốc từ TPAX (bằng phiên TPAX đang mở) và tải **thẳng**
lên Cloudinary bằng chữ ký do Edge Function cấp. App hiện ảnh nào có trước, ảnh đó lên trước.

- Ảnh để **riêng tư** (`type=authenticated`): chỉ xem được bằng đường dẫn có chữ ký do Edge Function cấp cho tài khoản quản trị.
- Mỗi hồ sơ một bộ ảnh, **giữ 1 ngày** rồi Edge Function xoá trên Cloudinary (người dùng chọn ngày 21/12/2026).
- Khoá Cloudinary chỉ nằm trong Supabase Secrets. Extension và app **không bao giờ** có API secret.
- Extension bản cũ trả "Loại yêu cầu chưa được hỗ trợ": app tự quay về cách làm nét theo lô (`photos_full` mode `medium`, b129).

Mã extension nằm ở `D:\TPAX-Tro-ly-extension-v1.35.72\extension` trên máy DESKTOP-C297LUE (bản I: cập nhật theo).
**Không đụng `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.**

## Dòng `tpax_jobs`

| Trường | Giá trị |
|---|---|
| `kind` | `photos_cloud` |
| `so_hs` | số hồ sơ TPAX, ví dụ `TPAX/XCG-01/2026/0008865` |
| `changes.bts` | danh sách `bt` (mã ảnh TPAX, giống cột `bt` của `tpax_photos`) cần đưa lên, **theo thứ tự ưu tiên** (tab người dùng đang xem trước). Rỗng/không có: lấy toàn bộ ảnh của hồ sơ |

## Edge Function `tasco-tpax-cloud`

`POST https://yxwmcpoklxpzlikxojez.supabase.co/functions/v1/tasco-tpax-cloud`
(header `Authorization: Bearer <access_token phiên Supabase của extension>`, `apikey: <anon key>`, tài khoản phải là quản trị)

```json
{ "action": "sign-upload", "so": "TPAX/XCG-01/2026/0008865", "bts": [123, 124] }
```
Trả về:
```json
{ "uploadUrl": "https://api.cloudinary.com/v1_1/<cloud>/image/upload", "token": "<24 ký tự hex>", "expiresAt": "…",
  "items": [ { "bt": 123, "fields": { "api_key": "…", "overwrite": "true", "public_id": "tpax/<token>/123",
      "signature": "…", "timestamp": 1766330000, "transformation": "c_limit,h_2600,w_2600,q_90", "type": "authenticated" } } ] }
```
Tối đa 400 `bt` một lần. Chữ ký dùng được khoảng 1 giờ; Cloudinary báo "Stale request" thì xin chữ ký lại.

## Extension cần làm

1. Nhận lệnh `photos_cloud` giống `photos_list` / `photos_full` (chỉ máy trung gian đã chọn trong `tpax_relay` nhận), đặt `status=running`.
2. Xác định danh sách ảnh: `changes.bts` nếu có, không thì toàn bộ ảnh hồ sơ (cùng nguồn với `photos_list`). Cần `so_id_dt` của từng ảnh
   để tải ảnh gốc: lấy từ dòng `tpax_photos` (`so_hs`, `bt`) hoặc từ danh sách ảnh TPAX như `photos_full` đang làm.
3. Gọi `sign-upload` (mỗi lần ≤ 400 `bt`).
4. Với từng ảnh, **song song tối đa 3**:
   - Tải ảnh gốc từ TPAX bằng **đúng hàm `photos_full` (ảnh gốc) đang dùng**. Không thu nhỏ: Cloudinary tự thu về ≤ 2600px (q90) khi nhận.
     Chỉ khi ảnh gốc > 9 MB thì thu về cạnh dài 2400px, JPEG 0.85 trước khi gửi.
   - `POST` `multipart/form-data` tới `uploadUrl`: trường `file` (Blob ảnh) **cộng đúng nguyên văn mọi trường trong `fields`**
     (không thêm, bớt, đổi giá trị; sai một trường là chữ ký hỏng).
   - Cloudinary trả JSON `{public_id, width, height, bytes}`. Kiểm tra `public_id === fields.public_id`.
   - Ghi (upsert, `onConflict: 'token,bt'`) vào bảng `tpax_cloud_photos`:
     `{token, so_hs, bt, public_id, width, height, bytes}`. RLS chỉ nhận bộ ảnh còn hạn và `public_id = 'tpax/'||token||'/'||bt`.
   - Lỗi một ảnh: thử lại 1 lần, vẫn lỗi thì bỏ qua ảnh đó, làm tiếp ảnh khác.
5. Cứ khoảng 5 ảnh cập nhật `result`: `Đang đưa ảnh lên Cloudinary: 12/57`.
6. Xong: `status=done`, `result`: `Đã đưa 57 ảnh lên Cloudinary.` (có ảnh lỗi thì thêm `, 2 ảnh lỗi`).
   Phiên TPAX hết hạn hoặc không ảnh nào lên được: `status=error`, `result` là lý do ngắn bằng tiếng Việt (app hiện nguyên văn),
   phiên TPAX hết hạn thì dùng đúng câu đang dùng cho `photos_list` (mã 428).
7. Không ghi ảnh ra ổ đĩa máy trung gian. Không ghi chữ ký hay `api_key` vào log.
8. `manifest.json`: thêm `https://api.cloudinary.com/*` vào `host_permissions` nếu chưa có (chỉ thêm, giữ nguyên các dòng khác).
   Tăng số phiên bản. Kiểm tra cú pháp bằng `node --check` (JS) và `JSON.parse` (manifest) trước khi báo xong.

## Sau khi sửa extension

Trên máy trung gian mở `brave://extensions`, bấm **Tải lại** ở extension TPAX, rồi F5 tab claim.tpax.vn.
Mở một hồ sơ trên app: ảnh chuyển dần sang ảnh nét. Bảng `tpax_jobs` có dòng `photos_cloud` trạng thái `done`.

## b206: tài khoản Cloudinary riêng

- Ảnh hồ sơ tạm dùng ba Supabase Secrets riêng: `TPAX_CLOUDINARY_CLOUD_NAME`, `TPAX_CLOUDINARY_API_KEY`, `TPAX_CLOUDINARY_API_SECRET`. Thư viện ảnh cá nhân và `tasco-cloudinary-usage` vẫn dùng `CLOUDINARY_*`.
- Chưa đủ ba khoá riêng: vẫn dùng tài khoản chung. Đủ ba khoá: bộ ảnh **mới** sang tài khoản riêng ngay, không cần deploy lại, không cần sửa app hay extension.
- `tpax_cloud_sets.cloud_name` ghi tài khoản giữ bộ ảnh (null = bộ trước b206, tài khoản chung). Bộ cũ vẫn xem và tự xoá ở tài khoản cũ trong 1 ngày.
- Đổi tài khoản riêng lần nữa: chờ các bộ cũ hết hạn và được dọn trước khi thay khoá, nếu không ảnh cũ nằm lại ở tài khoản đã bỏ và phải xoá tay thư mục `tpax/`.

## Extension 1.35.117: bỏ mức cắt 300 ảnh

`photos_list` trước đây chỉ lấy 300 ảnh đầu. TPAX trả ảnh tổn thất (TT) trước, nên hồ sơ nhiều ảnh (vd 0010604) mất hẳn nhóm toàn cảnh / 4 góc xe (TC) và giấy tờ (TL). Nay lấy tối đa 900 ảnh; vượt mức thì chỉ bớt ảnh TT ở cuối, TC / TL / CPL luôn đủ.

## b209 + extension 1.35.119: ảnh xe ở tab Tổn thất

4 góc xe, toàn cảnh, số khung, số máy, thông số lốp hiện ở khối "Ảnh xe" đầu tab Tổn thất (`XE_SLOTS`, `xePaint`), không còn trong tab Giấy tờ. Duyệt giấy tờ vẫn soát đủ `REQ_ALL`.
Đẩy ảnh từ máy dùng lệnh `doc_upload` với `ma='TPAX/GTTL/NN'`: 53 lái trước, 55 phụ trước, 54 lái sau, 56 phụ sau, 58 toàn cảnh, 15 số khung, 17 tem đăng kiểm (b240, hiện ở cả Ảnh xe lẫn Giấy tờ), 16 số máy, 18 lốp. `so_id_doi_tuong` (tùy chọn) gắn ảnh vào xe VCX như cửa sổ tải ảnh của TPAX.
Extension cũ hơn 1.35.119 chỉ nhận mã 15 trong nhóm này; mã khác báo "Mã mục giấy tờ không hợp lệ" và không tải gì.

## b245: khối "Hiện trường" trong Thông tin tai nạn

- Nhãn theo `ho_so.hien_truong`: D = Có hiện trường, K = Không có hiện trường; "Tình trạng xe" lấy `hien_truong_hthi`. Căn cứ 25/12/2026: 26 hồ sơ đã kết thúc giám định hiện trường đều là D, nhóm K không có hồ sơ nào.
- Ảnh: nhóm "Ảnh hiện trường" (`TPAX/GTTL/51`). Đang ở tab Thông tin thì máy trung gian làm nét nhóm này trước.
