# Màn duyệt hồ sơ bồi thường trên app (b131)

Tab **Duyệt** trong chi tiết hồ sơ TPAX của app mobile (chỉ quản trị). Mục tiêu: làm được mọi việc của
"Màn hình duyệt hồ sơ" trên extension TPAX (nút trên màn Phê duyệt), không cần ngồi máy tính.

Mọi thao tác ghi lên TPAX đi qua bảng `tpax_jobs` (Supabase `yxwmcpoklxpzlikxojez`) như các lệnh có sẵn.
Chỉ extension trên máy trung gian đã chọn trong `tpax_relay` nhận lệnh, chạy bằng phiên TPAX đang đăng nhập.
Phần tính toán ở `tasco-tpax-review.js` (test: `tests/tpax-review.test.cjs`), giao diện ở `tasco-tpax-claims.js` (khối b131).

## Danh sách chức năng và trạng thái

| # | Chức năng của Màn hình duyệt hồ sơ (extension) | Trên app | Ghi chú |
|---|---|---|---|
| 1 | Tab Duyệt giấy tờ: 9 giấy tờ bắt buộc (Bằng lái, Đăng kiểm, Đăng ký, Số khung, Tem đăng kiểm, Báo giá, GCN bảo hiểm, Thông báo tai nạn, Biên bản giám định), báo "Chưa có" | **Có đủ** | Lấy từ `detail.ho_so_giay_to` (trang_thai D = đã bổ sung), mặt sau gộp chung |
| 2 | Xem nhanh giấy tờ đã có | **Có đủ** | Ảnh thu nhỏ theo từng giấy tờ, bấm mở trình xem (ảnh Cloudinary b130) |
| 3 | Đẩy giấy tờ còn thiếu lên đúng mục | **Có đủ** | Lệnh có sẵn `doc_upload` |
| 4 | Đánh dấu Hợp lệ / Chưa hợp lệ, ghi chú, ghi chú nhanh ("Chưa có bằng lái VNeID"…) | Có trên app, nhớ trong máy | **Lưu lên TPAX chờ extension**: lệnh mới `doc_review` |
| 5 | Kiểm tra Thông tin tai nạn và Đánh giá tổn thất khớp giấy tờ | Có phần chắc chắn | GPLX/đăng kiểm hết hạn hay chưa có hiệu lực tại ngày tai nạn, ngoài hiệu lực bảo hiểm, thiếu số GPLX/số đăng kiểm/ngày/địa điểm/nguyên nhân, hạng mục chưa xác định mức độ/phương án/nơi sửa. Đối chiếu nội dung ảnh bằng AI ở tab Bổ sung |
| 6 | Kiểm tra theo QUY-TAC-DUYET-HO-SO.md | **Chờ nội dung tệp quy tắc** | Tệp nằm trong extension; phiên đọc mã (Lời giao A) chép nội dung ra để đưa vào app |
| 7 | Khung duyệt giá: từng hạng mục, giá duyệt, giảm giá, tổng | **Có đủ** theo `ton_that` | Bấm một dòng để sửa mức độ / phương án / nơi sửa / thu hồi (lệnh có sẵn `tt_edit`) |
| 8 | Gán Chính hãng / Không chính hãng hàng loạt | **Có đủ** | Một lệnh `tt_edit` nhiều dòng, chỉ dòng đang khác |
| 9 | Từng dòng báo giá gara, tên hạng mục hệ thống đang ghép | Có giao diện | **Chờ extension**: lệnh mới `price_get` |
| 10 | Cột khấu hao (phụ tùng thay mới), chỉnh % | Có giao diện, tính thành tiền | **Chờ extension**: lệnh mới `price_save` |
| 11 | AI đọc báo giá (đúng từng dòng, hạng mục phụ thì mức độ "Chưa xác định") | Có nút | **Chờ extension**: `price_get` với `ai:true` (dùng AI sẵn có của extension) |
| 12 | Gửi Zalo: gom giấy tờ thiếu / chưa hợp lệ kèm ghi chú | **Có đủ** | Soạn tin sửa được, Sao chép, Chia sẻ, Mở Zalo đúng người theo SĐT cán bộ xử lý |
| 13 | Chat Zalo người làm hồ sơ (SĐT cán bộ xử lý) | **Có đủ** | Mở `zalo.me/<SĐT>` trên điện thoại |
| 14 | Cảnh báo trước khi Hoàn tất nếu còn giấy tờ chưa hợp lệ | **Có đủ** | |
| 15 | Hoàn tất: tự điền "Đồng ý phê duyệt" và bấm Duyệt hồ sơ | Có giao diện | **Chờ extension**: lệnh mới `claim_approve` |
| 16 | Gửi người trình qua Zalo sau khi duyệt | **Có đủ** | Tin soạn sẵn + mở Zalo đúng người |
| 17 | Gửi bảo lãnh (Thông báo duyệt PASC + Bảo lãnh thanh toán cho cố vấn dịch vụ qua Zalo) | Có nút (hồ sơ Đã duyệt HSBT / bảo lãnh) | **Chờ extension**: lệnh mới `guarantee_send` |
| 18 | Thụ hưởng, quá trình xử lý | **Có đủ** | Thêm cho người duyệt xem đủ trên điện thoại |

Danh sách 1–17 dựng từ ghi chú yêu cầu của người dùng với extension. Muốn chắc đủ 100% cần đối chiếu với mã extension (Lời giao A).

## Lệnh mới cho extension

Cả 5 lệnh: nhận giống `doc_upload`/`tt_edit` (chỉ máy trung gian đã chọn), đặt `status=running`, xong `done`, lỗi `error`.
`result` là câu ngắn tiếng Việt (app hiện nguyên văn). Phiên TPAX hết hạn: dùng đúng câu đang dùng cho `photos_list` (mã 428).
Bảng `tpax_jobs` đã nhận 5 loại lệnh này (migration `20261222090000_tpax_jobs_kind_review.sql` đã chạy).

### `doc_review` — lưu đánh giá giấy tờ
`changes.rows`: `[{k, ma:'TPAX/GTTL/03', label, hop_le: 1 | 0 | null, ghi_chu}]`
Với mỗi dòng: trong danh sách "Hồ sơ giấy tờ" của hồ sơ, mọi mục đã bổ sung có mã `ma` hoặc `ma-1` (mặt sau): đặt ô Hợp lệ
(1 = hợp lệ, 0 = không hợp lệ, null = bỏ chọn) và Ghi chú, lưu bằng đúng hàm lưu mà tab "Duyệt giấy tờ" của extension đang dùng.
Xong: `Đã lưu đánh giá N giấy tờ.` rồi cho đồng bộ lại chi tiết hồ sơ (`detail`) để app thấy.

### `claim_approve` — Hoàn tất / Duyệt hồ sơ
`changes`: `{y_kien: 'Đồng ý phê duyệt', so_tien: 990000 | null, warn: [...]}`
Làm đúng như nút Hoàn tất của Khung duyệt giá: mở màn Phê duyệt của hồ sơ, điền `y_kien` vào ô ý kiến, bấm **Duyệt hồ sơ**.
An toàn: hồ sơ không ở bước có nút Duyệt thì `error` kèm trạng thái hiện tại. Nếu `so_tien` có giá trị và khác tổng đang duyệt trên
TPAX thì **không duyệt**, `error`: `Số tiền trên TPAX (X) khác app (Y), chưa duyệt.` Không tự gửi Zalo trong lệnh này.
Xong: `Đã duyệt hồ sơ trên TPAX.` và đồng bộ lại hồ sơ.

### `price_get` — lấy khung duyệt giá
`changes`: `{ai: false | true}`
Lấy Khung duyệt giá của hồ sơ (bằng API như extension đang lấy), ghi (upsert) vào `tpax_catalog`:
`k = 'price:' + so_hs`, `v = {at, src:'TPAX'|'AI', gara, lines:[…]}`; mỗi dòng:
`{id, stt, ten_bg, so_luong, gia_bg, tien_bg, loai_ten, thay_the_sc:'T'|'S', hang_muc, ten_hm, muc_do_ten, khau_hao:true|false, khau_hao_pt, gia_duyet, chinh_hang:'C'|'K', ai, ghi_chu}`.
`ai:true`: chạy "AI đọc báo giá" của extension trên ảnh báo giá của hồ sơ (đúng từng dòng báo giá, không gộp; hạng mục chưa có trên
biên bản mà ghép theo hạng mục phụ thì mức độ "Chưa xác định"), ghi kết quả vào cùng chỗ với `src:'AI'`, `ai:true` từng dòng. Không lưu lên TPAX.
Xong: `Đã lấy N dòng báo giá.`

### `price_save` — lưu khấu hao
`changes.lines`: `[{id, stt, ten_bg, hang_muc, khau_hao_pt}]` (chỉ dòng đã sửa). Đặt % khấu hao từng dòng trong Khung duyệt giá
và lưu bằng hàm lưu của TPAX, rồi làm lại bước ghi `tpax_catalog` như `price_get` để app thấy số mới. Không tìm thấy dòng nào khớp
(`id`/`stt` + `ten_bg`) thì bỏ qua dòng đó và báo trong `result`. Xong: `Đã lưu khấu hao N dòng.`

### `guarantee_send` — Gửi bảo lãnh
`changes`: `{}`. Chạy đúng chức năng "Gửi bảo lãnh" của extension cho hồ sơ này (Thông báo duyệt PASC + Bảo lãnh thanh toán gửi cố
vấn dịch vụ đã gán qua Zalo Web). Lệnh từ app: bỏ đếm ngược 10 giây (người dùng đã xác nhận trên app). Thiếu bảo lãnh vẫn gửi phần
có và ghi rõ trong `result`. Chưa gán cố vấn dịch vụ hoặc Zalo Web chưa mở trên máy trung gian: `error` kèm lý do.

---

## Lời giao A — phiên Claude Code trên máy trung gian DESKTOP-C297LUE, **chỉ đọc**

Thư mục: `D:\TPAX-Tro-ly-extension-v1.35.72\extension`.

Chỉ đọc mã, **không sửa, tạo hay xoá tệp nào**, không chạy lệnh ghi. Không đụng `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.

Hãy trả lời ngay trong cuộc trò chuyện:
1. Danh sách **đầy đủ** chức năng của "Màn hình duyệt hồ sơ" (nút trên màn Phê duyệt) và mọi thứ nó mở: Khung duyệt giá,
   tab Duyệt giấy tờ, Gửi Zalo, Hoàn tất, Gửi người trình qua Zalo, Gửi vào chat hồ sơ, Gửi bảo lãnh, kiểm tra theo quy tắc,
   AI đọc báo giá, và bất kỳ nút/tuỳ chọn nào khác trên màn đó. Mỗi chức năng: tên nút, đọc dữ liệu gì, gọi API TPAX nào
   (đường dẫn + tham số chính) hay thao tác DOM nào, ghi gì lên TPAX.
2. Nguyên văn nội dung `QUY-TAC-DUYET-HO-SO.md` (hoặc nơi extension giữ quy tắc kiểm tra).
3. Danh sách loại lệnh `tpax_jobs` extension đang nhận và hàm xử lý từng loại.
4. Đối chiếu với bảng chức năng trong `https://github.com/huyho711997-lgtm/tra-cuu-phu-tung/blob/main/docs/tpax-duyet-ho-so.md`:
   chức năng nào extension có mà bảng chưa có.

## Lời giao B — phiên Claude Code trên máy trung gian, **làm 5 lệnh mới**

Thư mục: `D:\TPAX-Tro-ly-extension-v1.35.72\extension` (bản I: cập nhật theo nếu ổ I: đang kết nối).

Thêm 5 loại lệnh `doc_review`, `claim_approve`, `price_get`, `price_save`, `guarantee_send` vào bộ nhận lệnh `tpax_jobs`
theo đúng mục "Lệnh mới cho extension" của tài liệu này
(`https://github.com/huyho711997-lgtm/tra-cuu-phu-tung/blob/main/docs/tpax-duyet-ho-so.md`).
Kiểm tra thêm: lệnh có sẵn `tt_edit` phải xử lý được `changes.rows` nhiều dòng trong một lệnh (app dùng cho Gán Chính hãng / Không chính hãng hàng loạt); nếu đang chỉ lấy dòng đầu thì sửa cho chạy hết các dòng.
Dùng lại đúng các hàm extension đang dùng cho Duyệt giấy tờ, Khung duyệt giá, Hoàn tất, AI đọc báo giá, Gửi bảo lãnh; không viết lại logic TPAX.

Ràng buộc bắt buộc:
- KHÔNG sửa, đăng ký lại hay gỡ `gia-han-phien.js`, và không đụng dòng đăng ký của nó trong `manifest.json`.
- `claim_approve` phải dừng khi số tiền TPAX khác `so_tien` của app, và khi hồ sơ không ở bước có nút Duyệt.
- Chỉ máy trung gian đã chọn trong `tpax_relay` nhận lệnh. Không ghi khoá hay mật khẩu vào log.
- Tăng số phiên bản trong `manifest.json`. Kiểm tra cú pháp bằng `node --check` từng tệp JS đã sửa và `JSON.parse` manifest trước khi báo xong.
- Xong thì nhắc người dùng: `brave://extensions` bấm Tải lại ở extension TPAX, rồi F5 tab claim.tpax.vn.
