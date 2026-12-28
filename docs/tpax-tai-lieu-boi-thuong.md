# Tài liệu bồi thường trên app (b279)

Bảng **Tài liệu bồi thường** mở bằng nút tài liệu trên đầu hồ sơ, **ở mọi trạng thái** (b289).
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
- Hồ sơ đã duyệt ("Đã duyệt …", "Đã bồi thường", "Chờ thanh toán", "Hoàn thành"): tự lấy sẵn một lần khi mở tab Duyệt, và ngay sau khi duyệt trên app (`dgStatusAfter` → `btdKick`). Trạng thái khác: chỉ lấy khi bấm mở bảng. Nút **Lấy lại** lấy bản mới.
- Hồ sơ chưa tới bước duyệt, TPAX chưa lưu mẫu nào: `btdocs` trả "TPAX chưa có tài liệu bồi thường…"; app không coi là lỗi, lấy GCN theo hợp đồng (`gcn`) rồi lấy `tb`, `bb`; các ô còn lại ghi "Chưa có trên TPAX". Mở lại bảng sau 5 phút, hoặc sau khi hồ sơ được duyệt, app tự lấy lại.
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

## b391: ẩn mẫu chưa có

Sau khi lấy xong, mẫu nào TPAX chưa có (không có PDF, không lỗi) không hiện thành dòng nữa; cuối bảng chỉ còn một dòng đếm,
ví dụ "5 mẫu chưa có trên TPAX." (hồ sơ chưa duyệt xong thì thêm "sẽ có khi TPAX sinh ra ở bước duyệt tương ứng").
Dòng lấy lỗi (có lý do, ví dụ máy trung gian chưa mở TPAX) vẫn hiện để biết mà bấm Lấy lại. Trong lúc đang lấy, các dòng vẫn hiện "Đang lấy…".

## b392: lấy nhanh hơn

### Số đo (tpax_jobs, hồ sơ 47B39582 / 0011457, 28/12 13:38)
Bảng lấy 3 lệnh **nối tiếp**: btdocs tạo 13:38:29 (chờ 1,1 s + chạy 3,1 s) → app mất 1,7 s (chờ vòng hỏi 1,5 s + tạo lệnh) → tb (1,0 + 2,3 s) → 2,6 s → bb (1,0 + 2,0 s).
Tổng **~15,1 s**, trong đó ~4,3 s là khoảng trống phía app giữa các lệnh và ~3 s là thời gian lệnh nằm chờ máy trung gian nhận.

Thống kê 3 ngày (contract_pdf, trung vị / 90%):
| Kết quả | Số lệnh | Chờ nhận | Chạy |
|---|---|---|---|
| "Không thấy PDF hệ thống" (tb/bb không có) | 96 | 1,3 / 18,8 s | **16,7 / 18,1 s** |
| btdocs | 43 | 1,1 / 3,5 s | 3,4 / 6,6 s |
| tb, bb in từ mẫu | 53 | 1,1 / 3,6 s | 1,9 / 2,8 s |
| gcn | 52 | 1,1 / 3,2 s | 1,9 / 2,3 s |

Máy trung gian xử lý **một lệnh một lúc** (27/12 14:38:37 gcn và btdocs tạo cùng giây, btdocs chỉ bắt đầu khi gcn xong).
Nên một lệnh "không thấy" làm mọi lệnh sau đó chờ thêm ~17 s.

### Đã sửa ở app
- Gửi btdocs, tb, bb **cùng lúc** (btdocs tạo trước). Máy trung gian làm nối tiếp không nghỉ; app không còn khoảng trống giữa các lệnh. Ước tính ~8-9 s cho ca trên.
- **Hiện dần**: tệp nào về trước hiện và mở/chia sẻ được ngay; đầu bảng ghi "Đã về N tài liệu, đang lấy tiếp…". Mẫu chính (GCN, 01.07…) về sau ~4-5 s.
- Vòng hỏi trạng thái 0,6 s trong 15 s đầu (trước 1,5 s), sau đó 1,5 s.
- Nhớ câu trả lời "Không thấy PDF hệ thống" / "chưa có tài liệu bồi thường" theo hồ sơ + loại trong 10 phút (chỉ trong bộ nhớ phiên). Mở lại bảng không bắt máy trung gian chờ 17 s nữa; **Lấy lại** thì hỏi lại.

### Đề xuất cho extension (chưa làm, không sửa máy trung gian từ app)
Theo thứ tự lợi ích. Phiên Claude Code trên máy trung gian làm, giữ nguyên `gia-han-phien.js` và dòng đăng ký của nó trong manifest.
1. **Báo "không thấy" nhanh**: nhánh tb/bb hiện chờ ~16-17 s trước khi báo "Không thấy PDF hệ thống". Đọc danh sách giấy tờ của hồ sơ (`ho_so_giay_to`) trước: mục không có tệp PDF đã bổ sung thì báo ngay (< 1 s); vòng chờ tệp (nếu cần) giới hạn ~4 s.
2. **Gộp vào btdocs**: thêm "Thông báo tai nạn" và "Biên bản giám định" vào kết quả btdocs (giới hạn tăng lên 8 PDF / 8 MB; app đã nhận tên theo `matches('tb'|'bb')` qua ô extra nếu gửi kèm, cần bổ sung nhận trong `btSlot` khi làm). Một lệnh thay ba: bớt 2 lần nhận lệnh (~1 s mỗi lần) và 2 lần mở hồ sơ trên TPAX.
3. **In song song trong một lệnh**: các mẫu của btdocs in bằng `Promise.all` (tối đa 3 cùng lúc) thay vì lần lượt.
4. **Nhận lệnh ngay**: lệnh mới đang chờ trung vị ~1,1 s, có lúc 99 s (27/12 18:53, máy trung gian không chạy). Dùng Supabase Realtime (INSERT trên tpax_jobs) để nhận tức thì, giữ vòng hỏi hiện có làm dự phòng.
5. (Tùy chọn) Chạy 2 lệnh `contract_pdf` cùng lúc cho **cùng một hồ sơ** khi chỉ đọc.
