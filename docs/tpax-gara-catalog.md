# Danh mục gara TPAX (liên kết / chưa liên kết) cho ô chọn Gara giám định (b277)

## App đã sẵn sàng
- Màn Đẩy lên TPAX của giám định từ xa, điều kiện "Gara giám định": ô chọn đọc `tpax_catalog` khóa `gara_giam_dinh` (`rpGaraLoad`, `TascoRemotePush.garageList`/`garaCatalog`).
- Có danh mục: nhóm "Gara liên kết", "Gara chưa liên kết" (gara chưa rõ loại vào "Gara trong danh mục TPAX"), rồi gara khác trên hồ sơ TPAX và Quản lý gara. Gợi ý theo gara hồ sơ nguồn ưu tiên gara trong danh mục.
- Chưa có danh mục: ô chọn ghi rõ là danh mục chưa đồng bộ về, tạm dùng tên gara trên các hồ sơ TPAX đã đồng bộ (25/12/2026: 33 gara) và Quản lý gara (18 gara).

## Việc của extension trên máy trung gian (đề xuất, chưa làm)
Hiện chưa có nguồn nào đưa danh mục này về: `tpax_catalog` chỉ có `hang_muc_ton_that`, `muc_do_ton_that`, `chat_files`, `dg_probe_src`; `tpax_claims` chỉ có gara đã gắn vào hồ sơ.

1. Trên tab claim.tpax.vn đã đăng nhập, đọc danh sách gara mà form Phân công giám định (`/CarClaim/CarInvestigation`) dùng để chọn gara, gồm cả gara liên kết và chưa liên kết. Xác minh trên máy: danh sách nằm trong `objDanhMuc` (như danh mục hạng mục) hay do form gọi API riêng; lấy đúng nguồn form đang dùng, không đoán tên trường.
2. Chỉ lấy mã, tên, cờ liên kết và địa chỉ gara. Không đọc thông tin khách hàng.
3. Ghi `tpax_catalog` k=`gara_giam_dinh`, `on_conflict=k`:
   ```json
   {"at":"2026-12-25T16:00:00.000Z","src":"<nguồn đã xác minh>","items":[{"ma":"G001","ten":"Tên gara như TPAX ghi","lk":true,"dia_chi":"..."}]}
   ```
   `lk`: `true` gara liên kết, `false` chưa liên kết, bỏ trống nếu TPAX không phân loại.
4. Đồng bộ cùng nhịp danh mục hạng mục (sau lần đồng bộ hồ sơ thành công, tối đa 12 giờ một lần). Không thay danh sách cũ bằng danh sách ngắn hơn 80% (trang chưa tải đủ). Có thể thêm lệnh `gara_catalog` để app yêu cầu đồng bộ ngay.
5. Không đụng `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`. Tăng phiên bản manifest, `node --check` tệp đã sửa, tải lại extension rồi F5 tab TPAX.

## Bước sau (nếu muốn)
`remote_prereq` hiện chỉ có `check` và `savePerson`. Có thể thêm chế độ điền gara đã chọn vào form Phân công giám định; khi đó app gửi `ma` gara trong danh mục, không gửi tên tự gõ.
