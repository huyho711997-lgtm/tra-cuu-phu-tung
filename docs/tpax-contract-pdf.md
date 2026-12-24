# Xem giấy chứng nhận bảo hiểm PDF gốc trên app

Nút **Xem GCN PDF** trong mục Hợp đồng bảo hiểm chỉ đọc khi người dùng bấm. Không dùng ảnh chụp trong nhóm giấy tờ, không gửi tài liệu qua Zalo/Drive; không sửa hợp đồng hoặc hồ sơ TPAX.

## Máy trung gian

Nguồn đã xác định qua extension: `docs-full.js` → "Xem toàn bộ thông tin hồ sơ" → "Hồ sơ giấy tờ/hình ảnh" → "Thông tin tài liệu hợp đồng" (giao diện mới: "Tài liệu cấp đơn", filter 4 và `data-case-hop-dong`). `page-hook.js` bắt blob PDF từ TPAX. Lệnh chỉ lấy dòng tên GCN / giấy chứng nhận, xác nhận đúng mã hồ sơ và `so_id` trước/sau khi đọc; mở tab riêng ở nền, đóng tab riêng sau khi hoàn thành. Không thao tác duyệt/lưu/gửi. Khi không có PDF, không dựng ảnh thay thế.

Trong thư mục repository:
```
node tools/tpax-gcn-pdf/install-relay.cjs "D:\TPAX-Tro-ly-extension-v1.35.72\extension"
```
Script kiểm tra cú pháp và neo chính xác, sao lưu 2 file hiện hữu, tăng phiên bản và không tự reload. Không sửa `gia-han-phien.js`, không thay đổi host permissions. Nếu đã sửa đồng thời hoặc nguồn khác, dừng thay vì ghi đè. Khi hàng đợi không có việc, reload extension đang dùng trong Brave. Mở lại TPAX nếu cần.

## Lệnh và tính riêng tư

`tpax_jobs.kind='contract_pdf'`, `changes.publicKey` là RSA public JWK của phiên xem; private key không rời bộ nhớ app. Extension mã hóa từng PDF bằng AES-GCM và mã hóa khóa AES bằng RSA-OAEP. Ràng buộc mã hồ sơ, job ID, tên và thứ tự tài liệu vào authenticated data. Kết quả `changes.envelope` chỉ chứa bản mã. App giải mã trong bộ nhớ, kiểm tra chữ ký định dạng %PDF-, rồi xóa nội dung bản mã từ job; khi người dùng thoát sớm, worker xóa bản mã quá 10 phút trên lệnh đã kết thúc. Không lưu PDF rõ vào kho ảnh hoặc Drive. Giới hạn 6 PDF, tổng 6 MB; lỗi được báo rõ.

Migration chỉ bổ sung kind, giữ nguyên allowlist hiện hữu và RLS admin-only. Job quá 10 phút không được thực hiện. Sau 120 giây chưa xong, app cho kiểm tra tiếp job cũ (không tự tạo lệnh trùng). Trình xem tài liệu nhận bản PDF cục bộ thay cho Drive, không có nút chia sẻ liên kết.

## Kiểm thử

`node --test tests/tpax-gcn-pdf.test.cjs` (dữ liệu giả, không đặt lệnh thật).
Cần kiểm tra máy trung gian giao tiếp được, mở một hồ sơ có GCN điện tử và xác nhận đúng PDF; thử trường hợp thiếu PDF và phiên TPAX hết hạn. Không nhấn Duyệt/Trả/Lưu trong kiểm thử.

## BB giám định và Thông báo tai nạn

Cùng lệnh `contract_pdf`, thêm `changes.documentType` = `gcn` (mặc định), `bb`, hoặc `tb`. BBGD/TB đọc nhóm **Giấy tờ / Mẫu in** của tab Ảnh, file (filter 0), trước hết ưu tiên file giấy tờ có tên đúng loại; giao diện TPAX cũ chọn Thông tin tài liệu PDF. Không lấy BB giám định hiện trường thay BB giám định. Bản mã gắn đúng loại vào AAD và client từ chối PDF loại khác. Cập nhật extension qua installer (chỉ nâng cấp relay trước đó có đúng hash, giữ nguyên phần dispatch). Nút trong Giấy tờ/Duyệt giấy tờ; khi TPAX báo Đã bổ sung (trang_thai D, chưa xóa, chon 1) sẽ không báo thiếu chỉ vì chưa có ảnh. Trạng thái này không tự duyệt hợp lệ và không giả định có PDF nếu chưa mở.

## Extension 1.35.118: hồ sơ chưa trình duyệt

Màn `/Manager/Approved` chỉ liệt kê hồ sơ đã trình, nên hồ sơ đang giám định (vd 0008471) luôn báo "Không tìm thấy đúng hồ sơ". Nay:

- `gcn`: gọi thẳng `getfilesthumnail` (`pm='BH'`, theo `so_id_hd` / `so_id_dt`) rồi `getfiles` (`pm='API'`) ngay trong tab TPAX đang mở, không mở tab mới. Không được mới quay về màn Phê duyệt.
- `tb` / `bb`: vẫn đọc màn Phê duyệt trước vì còn nhóm Mẫu in; hồ sơ chưa có ở đó thì đọc thẳng file PDF của hồ sơ.
- Luôn đối chiếu `so_hs` + `so_id` trước khi đọc, chỉ gọi API đọc.

## b220: tự lấy GCN theo hợp đồng vào mục Giấy chứng nhận bảo hiểm

Tab Giấy tờ (và Duyệt giấy tờ): khi đang xem giấy tờ, hồ sơ có số GCN hoặc số hợp đồng trong dữ liệu đồng bộ (`tpax_claims.gcn` / `so_hd`, ưu tiên `detail.ho_so`) và chưa có ảnh GCN, app tự gửi một lệnh `contract_pdf` loại `gcn` (cùng lệnh của nút Xem GCN PDF, extension không cần sửa). Mỗi lần mở hồ sơ chỉ tự lấy một lần; lỗi thì hiện "Lấy lại GCN từ hợp đồng" kèm lý do, không tự thử lại liên tục.

- Đang lấy: mục báo "Đang lấy", nút có vòng quay.
- Lấy được: mục tính là có ("Có · PDF hợp đồng"), nút "Xem GCN từ hợp đồng" mở PDF gốc từ bộ nhớ (không tạo lệnh mới trong 5 phút).
- Số GCN đồng bộ về chỉ để hiển thị, không tự coi là đủ. Không tự đánh dấu hợp lệ, không ghi gì lên TPAX.
