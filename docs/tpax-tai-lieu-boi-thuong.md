# Tài liệu bồi thường trên app (b279)

Khối **Tài liệu bồi thường** nằm đầu tab Duyệt giá (và màn duyệt hồ sơ bồi thường) khi hồ sơ đã duyệt
(trạng thái "Đã duyệt …", "Đã bồi thường", "Chờ thanh toán", "Hoàn thành"; không hiện khi còn chờ duyệt).
Giống tab "Tài liệu bồi thường" trên TPAX, gồm 6 PDF:

| Ô (`k`) | Tài liệu | Có khi |
|---|---|---|
| `gcn` | Giấy chứng nhận bảo hiểm | luôn có nếu hợp đồng có GCN điện tử |
| `0107` | BM.TPAX.XCG.01.07 Đề xuất phương án sửa chữa | đã có phương án |
| `0108` | BM.TPAX.XCG.01.08 Thông báo duyệt phương án sửa chữa | đã duyệt PASC |
| `0113` | BM.TPAX.XCG.01.13 Thông báo giải quyết bồi thường | đã duyệt bồi thường |
| `0114` | BM.TPAX.XCG.01.14 Bảo lãnh thanh toán | đã duyệt bảo lãnh |
| `0110` | BM.TPAX.XCG.01.10 Tờ trình bồi thường | có tờ trình bồi thường |

- Bấm một dòng: xem PDF gốc trong app (trình xem PDF riêng, như Xem GCN PDF). Nút bên phải: chia sẻ (bảng chia sẻ của máy) hoặc tải về khi máy không chia sẻ được tệp. Tên tệp có biển số xe.
- Tự lấy một lần khi mở tab của hồ sơ đã duyệt, và ngay sau khi duyệt trên app (sau khi đọc lại trạng thái, `dgStatusAfter` → `btdKick`). Nút **Lấy lại** lấy bản mới.
- Chỉ đọc TPAX. PDF chỉ giữ trong bộ nhớ phiên app (bộ nhớ đệm 5 phút của `TascoTpaxGcn.sessionCache`), không lưu Drive, không ghi kho ảnh.
- Mã: `btdHtml`, `btdLoad`, `btdKick`, `btdOpen`, `btdShare` trong `tasco-tpax-claims.js`; `BT_DOCS`, `btSlot`, `btSlots` trong `tasco-tpax-gcn.js`. Test: `tests/tpax-btd.test.cjs`.

## Lệnh: `contract_pdf` loại `btdocs`

Cùng kênh mã hóa của `contract_pdf` (docs/tpax-contract-pdf.md): `changes = {publicKey, documentType:'btdocs'}`, kết quả `changes.envelope`
(`version:1`, `documentType:'btdocs'`, tối đa 6 PDF, tổng 6 MB; AAD = `[so_hs, job_id, i, name, 'btdocs']`). App nhận tên tài liệu nào khớp một trong 6 ô ở trên
(theo số mẫu `01.07`, `01.08`, `01.13`, `01.14`, `01.10` hoặc tên mẫu; GCN theo "giấy chứng nhận"), tên khác bị từ chối cả lô.

**Extension hiện tại (relay `tools/tpax-gcn-pdf/contract-pdf-relay.js`) chưa có `btdocs`** và trả "Loại PDF không hợp lệ." App khi đó lấy tạm hai loại đã có:
`gcn` (GCN theo hợp đồng) và `pascbt` (in `ESCS_TO_TRINH_BOI_THUONG`, xếp vào ô 01.10), các ô còn lại ghi "Cần cập nhật extension để lấy mẫu này".

## Đặc tả cho extension (chưa làm, không sửa máy trung gian từ app)

Phiên Claude Code trên máy trung gian, thư mục extension đang dùng:

1. Trước khi viết, mở tab **Tài liệu bồi thường** của một hồ sơ đã duyệt bảo lãnh trên claim.tpax.vn (người dùng tự mở), bắt gói tin (DevTools > Network) để biết:
   - API liệt kê danh sách tài liệu của tab này (tên mẫu, mã mẫu in `ma_mau_in`, tham số `so_id`, `so_id_pa`, `loai`, `hanh_dong`, `bt`…);
   - cách TPAX in từng mẫu (nhiều khả năng `/common/printpdf` qua `CommonService().InPdf({ma_mau_in,…})` như tờ trình ở `printPasc`).
   Chức năng "Gửi bảo lãnh" của extension đã in được **Thông báo duyệt PASC (01.08)** và **Bảo lãnh thanh toán (01.14)**: dùng lại đúng mã mẫu in và tham số ở đó.
2. Thêm `btdocs` vào danh sách loại của `run()`; MAIN world, chỉ đọc: đối chiếu `so_hs` + `so_id` (`layThongTinChiTietHoSo`) trước khi in, rồi lấy lần lượt các mẫu TPAX đang liệt kê cho hồ sơ
   (bỏ qua mẫu TPAX không liệt kê), cộng GCN bằng nhánh `directDocs(…,'gcn')` sẵn có. Đặt `name` đúng tên TPAX hiển thị (ví dụ "BM.TPAX.XCG.01.14 Bảo lãnh thanh toán").
3. `seal(…, 'btdocs')`, trả câu "Đã lấy N tài liệu bồi thường từ TPAX." Không có mẫu nào thì `error` "TPAX chưa có tài liệu bồi thường của hồ sơ này."
4. Ràng buộc: chỉ gọi API đọc / in, không bấm Duyệt / Lưu / Gửi; không mở tab của người dùng; giới hạn 6 PDF, 6 MB. KHÔNG sửa, đăng ký lại hay gỡ `gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.
   Tăng phiên bản `manifest.json`, `node --check` từng tệp đã sửa, rồi nhắc người dùng tải lại extension và F5 tab claim.tpax.vn.
