# Làm PASC trên app (b132, b133 đổi tên) và Duyệt giá (sắp làm)

**Làm PASC** là tab trong chi tiết hồ sơ TPAX của app mobile (chỉ quản trị): dựng phương án sửa chữa từ báo giá gara ngay trên điện thoại.
b132 làm tab này dưới tên "Duyệt giá"; ngày 22/12/2026 người dùng chọn đổi tên thành **Làm PASC**, giữ nguyên chức năng (b133).
(Trước đó b131 là tab "Duyệt" kiểu duyệt cả hồ sơ, đã bỏ.)

**Duyệt giá** là tính năng riêng, sẽ làm đúng theo Khung duyệt giá của extension TPAX. Chưa có mã trên app: đang chờ bản mô tả
Khung duyệt giá do phiên chỉ đọc trên máy trung gian DESKTOP-C297LUE xuất ra (luồng, các cột, cách ghép hạng mục, cách tính,
API TPAX dùng để lấy và lưu, nút Hoàn tất). Có mô tả thì thêm mục "Duyệt giá" vào tài liệu này và làm theo đúng mô tả, không đoán.

Phần tính toán của Làm PASC ở `tasco-tpax-review.js` (test: `tests/tpax-review.test.cjs`), giao diện ở `tasco-tpax-claims.js` (khối b132, tab khoá `pasc`).
Phương án của mỗi hồ sơ lưu ở `tpax_catalog`, `k = 'price:' + so_hs` (app tự lưu mỗi lần sửa, mở trên máy khác vẫn còn).
Mọi thao tác ghi lên TPAX đi qua `tpax_jobs` (Supabase `yxwmcpoklxpzlikxojez`), chỉ extension trên máy trung gian đã chọn nhận lệnh.

## Chức năng của Làm PASC

| # | Chức năng (theo cách Khung duyệt giá của extension) | Trên app | Ghi chú |
|---|---|---|---|
| 1 | Hiện đúng từng dòng báo giá gara, không gộp theo hạng mục | **Có** | |
| 2 | AI đọc báo giá | **Có, chạy trên app** | AI nghiệp vụ của app (mô hình đọc giấy tờ đã chọn) đọc ảnh mục Báo giá của hồ sơ trên TPAX (ảnh Cloudinary b130), hoặc ảnh chọn từ máy |
| 3 | Tên gara báo + tên hạng mục hệ thống đang ghép | **Có** | Tự ghép theo tên bộ phận (bỏ chữ sơn/gò/hàn/tháo lắp…), sửa tay được |
| 4 | Ghép theo hạng mục phụ thì mức độ "Chưa xác định" | **Có** | Dòng chỉ là chi tiết của hạng mục (Ốp/Pát/Giá… cản trước) |
| 5 | Phụ tùng / nhân công / sơn, tiền trình (SL × đơn giá) và tiền duyệt | **Có** | |
| 6 | Cột khấu hao, chỉnh % (phụ tùng thay mới) | **Có** | Thành tiền duyệt tự trừ khấu hao |
| 7 | Gán Chính hãng / Không chính hãng hàng loạt | **Có** | Đổi mọi dòng + lưu nơi sửa các hạng mục lên TPAX (lệnh có sẵn `tt_edit`) |
| 8 | Giảm giá, tổng, chênh lệch | **Có** | % giảm giá mặc định theo TPAX (tiền giảm giá / giá duyệt) |
| 9 | Tham khảo kho giá | **Có** | `lich_su_bao_gia` cùng hãng + dòng xe, cùng cách gom giá của Kho giá, nút "Dùng" |
| 10 | Gửi Zalo: dòng điều chỉnh + giấy tờ thiếu / chưa hợp lệ | **Có** | Sao chép, Chia sẻ, mở Zalo đúng người làm hồ sơ (SĐT cán bộ xử lý) |
| 11 | Cảnh báo trước khi Hoàn tất nếu còn giấy tờ chưa hợp lệ | **Có** | Thêm cảnh báo dòng chưa nhập tiền duyệt / chưa ghép hạng mục |
| 12 | Gửi người trình qua Zalo sau khi duyệt | **Có** | |
| 13 | Lấy khung duyệt giá đang có trên TPAX | Có nút | **Chờ extension**: `price_get` |
| 14 | Lưu khung duyệt giá (giá duyệt, khấu hao, ghép hạng mục) lên TPAX | Có nút | **Chờ extension**: `price_save` |
| 15 | Hoàn tất: tự điền "Đồng ý phê duyệt" và bấm Duyệt hồ sơ | Có nút | **Chờ extension**: `claim_approve`. App lưu khung (`price_save`) trước rồi mới duyệt |

Danh sách dựng từ ghi chú yêu cầu người dùng với extension. Muốn chắc đủ 100% cần đối chiếu mã extension (Lời giao A).

## Lệnh cho extension

Nhận giống `doc_upload`/`tt_edit` (chỉ máy trung gian đã chọn trong `tpax_relay`), `status=running`, xong `done`, lỗi `error`.
`result` là câu ngắn tiếng Việt (app hiện nguyên văn). Phiên TPAX hết hạn: dùng đúng câu đang dùng cho `photos_list` (mã 428).
Bảng `tpax_jobs` đã nhận các loại lệnh này (migration `20261222090000_tpax_jobs_kind_review.sql` đã chạy; `doc_review`,
`guarantee_send` cũng có trong danh sách nhưng app b132 không dùng).

### Dạng khung duyệt giá (`tpax_catalog.v`)
```json
{ "at": "ISO", "src": "TPAX | AI | app", "gara": "", "gg": 10, "tpax": "ISO lần lưu lên TPAX gần nhất",
  "lines": [ { "id": "", "ten_bg": "Sơn cản trước", "loai": "PT | NC | SON", "sl": 1, "don_gia": 800000, "tien": 800000,
               "hang_muc": "TPAX/HMTT/XCG/0497", "ten_hm": "Cản trước", "so_id_doi_tuong": "", "lh_nv": "VCX_MAIN",
               "phu": false, "muc_do_ten": "Vỡ", "duyet": 600000, "kh": 0, "ch": "C | K | rỗng", "ghi_chu": "" } ] }
```
`tien` là tiền gara trình, `duyet` là tiền duyệt trước khấu hao, `kh` là % khấu hao (chỉ phụ tùng), `gg` là % giảm giá.

### `price_get` — lấy khung duyệt giá từ TPAX
`changes`: `{ai:false}`. Lấy Khung duyệt giá của hồ sơ bằng đúng cách extension đang lấy (API TPAX), ghi (upsert, `onConflict:'k'`)
vào `tpax_catalog` theo dạng trên với `src:'TPAX'`, mỗi dòng báo giá một dòng (không gộp). Xong: `Đã lấy N dòng báo giá.`

### `price_save` — lưu khung duyệt giá lên TPAX
`changes` (app gửi đủ, extension dùng phần TPAX cần):
- `lines`: từng dòng `{id, stt, ten_bg, loai, sl, don_gia, tien, hang_muc, ten_hm, so_id_doi_tuong, lh_nv, phu, muc_do_ten, duyet, kh, duyet_sau_kh, chinh_hang, ghi_chu}`
- `items`: gộp theo hạng mục hệ thống `{hang_muc, ten_hm, so_id_doi_tuong, lh_nv, chinh_hang, kh, PT:{trinh,duyet}, NC:{trinh,duyet}, SON:{trinh,duyet}}` (duyệt đã trừ khấu hao)
- `giam_gia_pt`, `tong_trinh`, `tong_duyet`, `tien_giam`, `tong_sau`, `unmatched` (tên các dòng chưa ghép)

Lưu bằng đúng hàm lưu mà Khung duyệt giá của extension đang dùng (giá duyệt từng dòng/hạng mục, % khấu hao, nơi sửa, ghép hạng mục;
dòng ghép hạng mục phụ: mức độ "Chưa xác định"). Dòng chưa ghép thì bỏ qua và ghi tên trong `result`. Xong, đọc lại tổng duyệt trên TPAX,
ghi lại `tpax_catalog` như `price_get` (giữ `src`), `result`: `Đã lưu N dòng, tổng duyệt X đ.`

### `claim_approve` — Hoàn tất
`changes`: `{y_kien:'Đồng ý phê duyệt', so_tien: 1746000 | null, warn:[…]}`.
Như nút Hoàn tất của Khung duyệt giá: mở màn Phê duyệt, điền `y_kien`, bấm **Duyệt hồ sơ**. Dừng (`error`, không duyệt) khi
hồ sơ không ở bước có nút Duyệt, hoặc `so_tien` có giá trị mà khác tổng duyệt trên TPAX: `Số tiền trên TPAX (X) khác app (Y), chưa duyệt.`
Xong: `Đã duyệt hồ sơ trên TPAX.` và đồng bộ lại hồ sơ.

### Kiểm tra thêm `tt_edit`
App gửi `tt_edit` nhiều dòng trong một lệnh (Gán Chính hãng / Không chính hãng cho tất cả). Trước giờ chỉ gửi 1 dòng; nếu extension
chỉ lấy dòng đầu thì sửa cho chạy hết `changes.rows`.

---

## Lời giao A — phiên Claude Code trên máy trung gian DESKTOP-C297LUE, **chỉ đọc**

Thư mục: `D:\TPAX-Tro-ly-extension-v1.35.72\extension`. Chỉ đọc mã, **không sửa, tạo hay xoá tệp nào**.
Không đụng `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.

Trả lời ngay trong cuộc trò chuyện:
1. Danh sách **đầy đủ** chức năng của **Khung duyệt giá** (mở từ "Màn hình duyệt hồ sơ" trên màn Phê duyệt): mọi cột, nút, tuỳ chọn;
   AI đọc báo giá (prompt, cách ghép hạng mục, quy tắc hạng mục phụ); khấu hao; gán nơi sửa hàng loạt; Gửi Zalo; Hoàn tất; Gửi người trình.
2. Khung duyệt giá đọc và lưu dữ liệu bằng API TPAX nào (đường dẫn, tham số chính, tên trường giá trình / giá duyệt / khấu hao / nơi sửa / giảm giá).
3. Đối chiếu với bảng chức năng của tài liệu này
   (`https://github.com/huyho711997-lgtm/tra-cuu-phu-tung/blob/main/docs/tpax-duyet-ho-so.md`): extension có gì mà bảng chưa có.

## Lời giao B — phiên Claude Code trên máy trung gian, **làm 3 lệnh duyệt giá**

Thư mục: `D:\TPAX-Tro-ly-extension-v1.35.72\extension` (bản I: cập nhật theo nếu ổ I: đang kết nối).

Thêm `price_get`, `price_save`, `claim_approve` vào bộ nhận lệnh `tpax_jobs` theo mục "Lệnh cho extension" của tài liệu này,
và cho `tt_edit` chạy hết các dòng. Dùng lại đúng các hàm Khung duyệt giá / Hoàn tất của extension; không viết lại logic TPAX.

Ràng buộc bắt buộc:
- KHÔNG sửa, đăng ký lại hay gỡ `gia-han-phien.js`, và không đụng dòng đăng ký của nó trong `manifest.json`.
- `claim_approve` phải dừng khi tổng tiền TPAX khác `so_tien` của app, và khi hồ sơ không ở bước có nút Duyệt.
- Chỉ máy trung gian đã chọn trong `tpax_relay` nhận lệnh. Không ghi khoá hay mật khẩu vào log.
- Tăng số phiên bản trong `manifest.json`. Kiểm tra cú pháp bằng `node --check` từng tệp JS đã sửa và `JSON.parse` manifest trước khi báo xong.
- Xong thì nhắc người dùng: `brave://extensions` bấm Tải lại ở extension TPAX, rồi F5 tab claim.tpax.vn.
