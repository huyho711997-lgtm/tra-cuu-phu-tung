# Đẩy PDF vào mục giấy tờ TPAX (b388) — đặc tả cho extension máy trung gian

App (tab Giấy tờ của Hồ sơ TPAX) cho chọn cả ảnh lẫn PDF ở ba mục **Báo giá** (`TPAX/GTTL/19`),
**Thông báo tai nạn** (`TPAX/GTTL/01`), **Biên bản giám định** (`TPAX/GTTL/14`). Ảnh vẫn đi như cũ.
PDF đi bằng lệnh `doc_upload` đã có, thêm trường `files`. Extension hiện tại chỉ hiểu `paths` (ảnh JPEG),
nên cần bổ sung phần dưới đây. Chưa bổ sung thì app báo "Extension trên máy trung gian chưa nhận tệp PDF",
không có tệp nào lên TPAX (không tải nhầm PDF thành ảnh).

## Lệnh app gửi

`tpax_jobs` kind `doc_upload`, `so_hs` như cũ, `changes`:

| Trường | Ý nghĩa |
|---|---|
| `k`, `ma`, `label` | như lệnh ảnh (`ma` = `TPAX/GTTL/19` / `01` / `14`) |
| `paths` | luôn `[]` với lệnh PDF |
| `files` | 1–3 mục `{path, name, mime}`; `path` trong bucket Supabase `tpax-cache` (đuôi `.pdf`, contentType `application/pdf`), `name` là tên tệp gốc đã làm sạch, luôn kết thúc `.pdf`, `mime` = `application/pdf` |

App đã kiểm tra trước khi gửi: tệp bắt đầu bằng `%PDF-`, không rỗng, ≤ 10 MB/tệp, tối đa 6 tệp mỗi lần
(chia lệnh 3 tệp). Mã lệnh do app đặt, gửi lại không sinh lệnh thứ hai (như lệnh ảnh).

## Extension cần làm (`jobDocUpload` trong `kho-gia-cloud.js`)

1. Nếu `changes.files` là mảng không rỗng: với từng mục, tải tệp từ `tpax-cache` theo `path`, kiểm tra lại 5 byte
   đầu là `%PDF-` (sai thì dừng cả lệnh, báo lỗi, không tải tệp nào).
2. Tạo `File([blob], name, {type:'application/pdf'})` và tải vào đúng mục `ma` bằng cùng đường đang dùng cho
   GCN theo hợp đồng (`/upload/uploadfile`, xem `docs/tpax-luu-gcn.md`). Không đổi tên tệp sang `.jpg`,
   không nén, không chuyển sang ảnh.
3. Đọc lại danh sách tệp của mục để xác nhận, rồi `syncManualClaim` như lệnh ảnh (để `detail.ho_so_giay_to`
   có `trang_thai = D` cho mục đó).
4. Kết quả `done`: chuỗi **phải có chữ "PDF"**, ví dụ `Đã tải 2 PDF vào Báo giá và xác nhận`. App dùng chữ này
   để phân biệt với extension cũ (cũ trả "Đã tải 0 ảnh…" thì app báo lỗi, không báo xong giả).
5. Lỗi: `error` với lý do cụ thể có chữ "PDF" (ví dụ `TPAX từ chối PDF: tệp quá lớn`). App hiện nguyên văn.
6. Xoá tệp tạm trong `tpax-cache` sau khi tải xong, như lệnh ảnh.
7. Giữ nguyên các bảo vệ đang có của `doc_upload`: chỉ máy trung gian đã chọn nhận, tự mở đúng hồ sơ `so_hs`,
   kiểm tra hồ sơ đích (`tpax-remote-target`) cho lệnh có `src` bắt đầu `remote:`.
8. Lệnh có cả `paths` (ảnh) và `files` (PDF) hiện app không gửi; nếu gặp thì làm ảnh trước rồi PDF.

## Kho tạm `tpax-cache`

Nếu bucket đang giới hạn loại tệp chỉ ảnh, cần thêm `application/pdf` và giới hạn dung lượng ≥ 10 MB.
Chưa cho phép thì app báo ngay "Kho tạm chưa nhận tệp PDF này…" (không thử lại, không tạo lệnh).

## Hiển thị trên app

- Đang gửi / lỗi: ô "PDF" cạnh ảnh của mục, có vòng xoay hoặc dấu "!"; bấm để xem trạng thái, đẩy lại hoặc bỏ.
- Đã lên: ô "PDF · Xem" (cùng kiểu Giấy chứng nhận bảo hiểm), bấm mở trình xem PDF của app bằng bản vừa gửi
  (giữ trong phiên). Huy hiệu mục đổi thành "Có · N tệp".
- Mở lại app sau đó: danh sách ảnh TPAX không có PDF, nên Báo giá tính là có theo `ho_so_giay_to` (D) của TPAX
  ("Đã bổ sung"); Thông báo tai nạn / Biên bản giám định theo cách đang dùng (PDF hệ thống hoặc trạng thái D).
- Trên app iPhone, ba mục này dùng bảng chọn của hệ thống (Thư viện ảnh / Chụp ảnh / Chọn tệp) để chọn được PDF
  trong Tệp; các mục khác vẫn mở thẳng thư viện ảnh.

## Làm PASC: AI đọc báo giá PDF (b389)

- "Đọc báo giá bằng AI" lấy theo thứ tự: PDF báo giá đang có trên app (PDF vừa đẩy trong phiên, hoặc PDF còn
  trong hàng đợi đẩy kể cả khi đẩy lỗi), rồi ảnh mục Báo giá của TPAX. Tổng tối đa 10 trang/ảnh.
- "Ảnh từ máy" nhận cả ảnh và PDF. Trang PDF được dựng thành ảnh ngay trên app (`TascoForms.pdfImages`, cùng bộ
  dựng xem PDF hệ thống) rồi gửi đúng mô hình AI đang chọn như ảnh. PDF có mật khẩu / hỏng thì bỏ qua và báo tên tệp.
- **Chưa làm (cần extension):** lấy PDF đang nằm trong mục Báo giá trên TPAX về app. Danh sách ảnh (`photos_list`)
  không có PDF. Đề xuất: cho lệnh `contract_pdf` nhận `documentType: 'bg'`, trả các PDF của mục `TPAX/GTTL/19`
  theo đúng phong bì mã hoá đang dùng cho `tb`/`bb` (RSA-OAEP + AES-GCM, tối đa 6 tệp, AAD có `'bg'`).
  App sẽ thêm `bg` vào `TascoTpaxGcn.TYPES` và bỏ kiểm tra tên tệp cho loại này khi extension có.
  Hiện app báo: "Mục Báo giá trên TPAX đã có tệp (thường là PDF) nhưng app chưa lấy được tệp đó về…" khi TPAX ghi
  mục Báo giá "Đã bổ sung" mà app không có ảnh/PDF nào.
