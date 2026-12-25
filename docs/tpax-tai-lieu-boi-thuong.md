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

**Đã làm ở extension 1.35.133** (`btDocs` trong `contract-pdf-relay.js`, chỉ đọc): không in mẫu mới. Sau khi duyệt, TPAX đã lưu sẵn các PDF
trong tài liệu hồ sơ (`CarInvestigation/getfilesthumnail`, tên `BM.TPAX.XCG.01.xx …` và "Giấy chứng nhận bảo hiểm"); lệnh lấy bản có `bt` lớn nhất
của mỗi mẫu bằng `getfiles`. Hồ sơ không lưu GCN thì lấy GCN theo hợp đồng. Extension cũ hơn trả "Loại PDF không hợp lệ." và app lấy tạm `gcn` + `pascbt`.

## b281–b282

Mở bằng nút tài liệu trên đầu hồ sơ (cạnh Lịch sử), không còn nằm trong tab Duyệt. Thêm **Thông báo tai nạn** (`tb`) và **Biên bản giám định** (`bb`), lấy bằng hai lệnh `contract_pdf` loại `tb`, `bb` sau lệnh `btdocs`.

**1.35.135:** TB tai nạn và biên bản giám định không được TPAX lưu trong hồ sơ. Lệnh `tb`/`bb` lấy PDF đã lưu nếu có, không có thì in mẫu `ESCS_TBTN_YCBT` (BM.01.01) / `ESCS_BBGD_XAC_DINH_THIET_HAI_XCG` (BM.01.04) bằng `printForm` (chỉ đọc).
