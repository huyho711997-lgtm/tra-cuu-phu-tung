# Lệnh `tt_photo`: đẩy ảnh tổn thất vào hạng mục trên TPAX (b109)

App (nút **Đẩy lên TPAX** ở hồ sơ giám định từ xa đã xong) đã gửi lệnh này. Extension trên máy trung gian
**chưa có** phần nhận lệnh: cho tới khi có, extension trả "Loại yêu cầu chưa được hỗ trợ", app báo
"Extension trên máy trung gian chưa có lệnh tải ảnh tổn thất" và dừng các hạng mục còn lại. Không có gì bị ghi lên TPAX.

Tài liệu này là đặc tả cho phần extension (thư mục `D:\TPAX-Tro-ly-extension-v1.35.72\extension` trên máy DESKTOP-C297LUE).
Không đụng `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.

## Dòng `tpax_jobs`

| Trường | Giá trị |
|---|---|
| `kind` | `tt_photo` |
| `so_hs` | số hồ sơ TPAX, ví dụ `TPAX/XCG-01/2026/0008865` |
| `changes.ten` | tên hạng mục theo danh mục TPAX, ví dụ `Đèn pha trái` |
| `changes.hang_muc` | mã hạng mục trong danh mục, ví dụ `TPAX/HMTT/XCG/0020` |
| `changes.create` | `false`: hạng mục đã có trên hồ sơ, chỉ tải ảnh. `true`: hồ sơ chưa có hạng mục này, tạo mới rồi tải ảnh |
| `changes.so_id_doi_tuong` | đối tượng xe (giống `so_id_doi_tuong` của bảng tổn thất / `ds_doi_tuong` nhóm XE) |
| `changes.lh_nv` | nghiệp vụ, thường `VCX_MAIN` |
| `changes.muc_do` | mã mức độ `TPAX/MĐTT/xx` lấy từ mô tả của garage, hoặc rỗng |
| `changes.thay_the_sc` | `T` (thay thế), `S` (sửa chữa) hoặc rỗng |
| `changes.mo_ta` | mô tả tổn thất garage/GĐV ghi (chỉ để tham khảo, tối đa 200 ký tự) |
| `changes.paths` | 1–6 đường dẫn ảnh JPEG trong bucket Supabase `tpax-cache` (cùng cách `doc_upload` đang lấy ảnh) |
| `changes.src` | `remote:<mã hồ sơ từ xa>`, app dùng để không đẩy trùng; extension bỏ qua |

## Extension cần làm

1. Nhận lệnh giống `doc_upload` / `tt_edit` (chỉ máy trung gian đã chọn trong `tpax_relay` nhận), kiểm tra tab TPAX đang mở đúng `so_hs`
   (hoặc tự mở hồ sơ như `doc_upload` đang làm).
2. Tìm dòng hạng mục trên bảng "Đánh giá thiệt hại chi tiết" theo `hang_muc` + `so_id_doi_tuong`.
   - Tìm thấy đúng 1 dòng: dùng dòng đó (kể cả khi `create=true`, để không tạo trùng nếu GĐV vừa thêm).
   - Không có và `create=true`: thêm hạng mục bằng **đúng hàm lưu của TPAX** (như "Tạo hạng mục nhanh"/`tt_edit`):
     mã `hang_muc`, đối tượng, nghiệp vụ, `muc_do` (rỗng thì `TPAX/MĐTT/16` Chưa xác định), `thay_the_sc` (rỗng thì để mặc định của TPAX).
     Không điền giá. Đọc lại bảng để chắc có đúng 1 dòng mới.
   - Không có và `create=false`, hoặc tìm thấy nhiều dòng: báo lỗi, không làm gì.
3. Tải các ảnh trong `paths` vào đúng hạng mục đó (cùng cách nút "Tải ảnh hạng mục" đang làm). Không tải trùng: nếu hạng mục đã có ảnh
   thì báo lỗi "Hạng mục đã có ảnh trên TPAX" (app đã kiểm tra trước, đây là lớp chặn thứ hai).
4. Xác nhận lại danh sách ảnh của hạng mục rồi ghi `status`:
   - `done`, `result`: `Đã tạo hạng mục Đèn pha trái và tải 2 ảnh, đã xác nhận trên TPAX.` hoặc `Đã tải 2 ảnh vào Cản trước, đã xác nhận trên TPAX.`
   - `error`, `result`: lý do ngắn bằng tiếng Việt (app hiện nguyên văn cho người dùng).
5. Xoá ảnh tạm trong `tpax-cache` sau khi tải xong (như `doc_upload`).
6. Tăng số phiên bản trong `manifest.json`, kiểm tra cú pháp bằng `node --check` trước khi báo xong.

## Sau khi sửa extension

Trên máy trung gian, mở `brave://extensions`, bấm **Tải lại** ở extension TPAX, rồi F5 tab claim.tpax.vn.
Lần đẩy thật đầu tiên, người dùng tự bấm trên app và mở TPAX xem lại hạng mục mới.

## Lỗi "chưa nạp hàm lưu hạng mục" khi tạo hạng mục mới (23/12/2026, b129)

Hồ sơ TPAX/XCG-01/2026/0001759: 19 lệnh `tt_photo` có `create=true` đều lỗi trong 5 giây, giấy tờ và tab Tai nạn vẫn đẩy được.
Extension 1.35.110 trên máy trung gian trả hai câu:
- "Trang TPAX chưa nạp hàm lưu hạng mục. Hãy mở một hồ sơ trên TPAX, vào Hồ sơ giám định rồi F5 và thử lại."
- "Chưa tìm được tab Hồ sơ giám định có đầy đủ chức năng lưu hạng mục. Không tải ảnh. Mở hồ sơ giám định trên máy trung gian rồi kiểm tra lại."

**Nguyên nhân:** hàm lưu hạng mục của TPAX chỉ có trong trang khi màn Hồ sơ giám định của một hồ sơ đang mở.
Extension đang dựa vào việc người dùng đã tự mở sẵn màn đó trên máy trung gian. Lệnh `doc_upload` và `accident_edit` không cần màn này nên vẫn chạy.
App gửi lệnh đúng: mã hạng mục, đối tượng, nghiệp vụ đều có.

**Extension cần sửa** (máy trung gian, không đụng `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`):
1. Khi nhận `tt_photo` có `create=true` mà tab TPAX chưa có hàm lưu hạng mục: tự mở hồ sơ `so_hs` (như `doc_upload` đang tự mở hồ sơ),
   tự vào màn Hồ sơ giám định, chờ tới khi hàm lưu hạng mục có trong trang (tối đa khoảng 30 giây), rồi mới tạo hạng mục.
2. Chỉ báo lỗi khi đã tự mở mà vẫn không có hàm lưu. Giữ nguyên lớp chặn tạo trùng (tìm dòng theo `hang_muc` + `so_id_doi_tuong` trước khi tạo).
3. Các lệnh `tt_photo` xếp hàng liền nhau cho cùng `so_hs`: mở màn một lần, dùng lại cho các lệnh sau.
4. Tăng số phiên bản trong `manifest.json`, `node --check` các tệp đã sửa. Sau đó tải lại extension ở `brave://extensions` và F5 tab claim.tpax.vn.

**Trong lúc chờ sửa extension:** trên máy trung gian mở hồ sơ trên claim.tpax.vn, vào tab Hồ sơ giám định, F5, rồi bấm "Đẩy tiếp" trên app.
App b129 hiện đúng cách xử lý này, kèm số hồ sơ, và hiện đủ câu lỗi (trước đây bị cắt còn 90 ký tự).

## b274: tên mục TPAX cho ảnh tổng thể và ảnh hiện trường của hồ sơ giám định từ xa

- "Toàn cảnh, hiện trường" là tên **loại ảnh** `TC` trên TPAX, gom nhiều mục. Không dùng làm tên mục để chọn.
- Ảnh tổng thể / 4 góc chéo của giám định vào mục **"Ảnh toàn cảnh xe"** (`TPAX/GTTL/58`). Ảnh nơi xảy ra tai nạn vào mục **"Ảnh hiện trường"** (`TPAX/GTTL/51`). Hai mã này trùng với khối "Ảnh xe" tab Tổn thất (`XE_SLOTS`) và khối Hiện trường (b245).
- `TascoRemotePush.classify`: tên có tổng thể / toàn cảnh / 4 góc chéo là `overall`, kể cả tên cũ "Toàn cảnh, hiện trường"; tên chỉ ghi hiện trường là `scene`. `plan()` có thêm `scene`.
- Hồ sơ cũ đã lưu "Toàn cảnh, hiện trường": app hiện là "Ảnh toàn cảnh xe" và ô Đổi tên chọn sẵn mục đó (`pickName`); bấm Lưu mới ghi tên mới vào hồ sơ. App không tự sửa dữ liệu cũ.
- Hai mục vẫn là GĐV tải tay khi đẩy hồ sơ từ xa. Extension đã nhận `doc_upload` với `ma='TPAX/GTTL/58'` (từ extension 1.35.119, khối Ảnh xe), nên có thể nối đẩy tự động mục "Ảnh toàn cảnh xe" ở bước sau. Mã 51 chưa thấy ghi nhận extension nhận.

## b276: màn Đẩy lên TPAX — thẻ chờ và ô chọn gara giám định

- Chờ chuẩn bị (`m.st='load'`) dùng thẻ xanh đậm chung với "Đang đồng bộ hồ sơ" và Lưu & duyệt (`tp-load-card`, `tp-load-orbit`, `tp-dg-runsteps`, `tp-dg-runtime`). Bước theo `m.fx`/`m.step`: tìm hồ sơ, đọc hồ sơ + máy trung gian, điều kiện phân công, giấy tờ đã có, tra mã hạng mục (chỉ khi có ảnh tổn thất); lưu đại diện có bộ bước riêng. Vòng xoay giữ nhịp qua các lần vẽ lại nhờ `animation-delay` âm; đồng hồ chờ do `rpFxClock` chạy. Khi gửi ảnh (`run`) dùng thẻ cùng kiểu với thanh tiến độ. Không đổi lệnh hay luồng.
- Điều kiện "Gara giám định": ô chọn mở danh mục có tìm kiếm. Nguồn: tên gara trên hồ sơ TPAX đã đồng bộ (danh sách đang tải, chưa có thì đọc `tpax_claims.gara`) và Quản lý gara (`tasco_rescue_garages`). `TascoRemotePush.garageList` gộp cách ghi, ưu tiên tên TPAX, gợi ý theo gara hồ sơ nguồn / hồ sơ nhận; chưa có tên thì điền sẵn gợi ý (`rpGaraKick`). Gõ tên không có trong danh mục vẫn dùng được.
- Chọn trên form Phân công giám định của TPAX vẫn do người dùng làm. `remote_prereq` của extension chỉ có `check` và `savePerson`, chưa có lệnh điền gara.
