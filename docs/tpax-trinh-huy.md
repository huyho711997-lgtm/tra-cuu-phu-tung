# Trình hủy hồ sơ từ app (b456)

## TPAX làm gì khi hủy (đọc từ 27 hồ sơ "HSBT hủy" và màn hồ sơ 0005405, 31/12/2026, chỉ đọc)

- Nút **Trình hủy hồ sơ** (`#btnHuyHoSo`, lớp `escs_pquyen` = theo phân quyền) ở góc dưới cột trái màn hồ sơ giám định. Cạnh đó là **Trình từ chối** (`#btnTrinhTuChoiHoSo`) và **Chuyển người xử lý**: không làm trong bản này.
- Hộp `#modalHuyHoSo`: ẩn `ma_doi_tac`, `so_id`; `textarea name="nd"` bắt buộc, `maxlength=200`, placeholder "Nhập lý do đề nghị hủy hồ sơ (gửi lãnh đạo duyệt)"; nút `#btnLuuHuyHoSo` "Trình hủy hồ sơ" và "Đóng". Không chọn người duyệt.
- TPAX **không hủy ngay**. Nhật ký: "Trình phê duyệt hủy hồ sơ do: <lý do>" → "Nhận soát xét … - Trình duyệt huỷ hồ sơ (level 5)" → "Phê duyệt hủy hồ sơ: <ý kiến> (duyệt thay N cán bộ)" → TTHS/17 "HSBT hủy".
- Trong lúc chờ: trạng thái giữ nguyên, `ho_so.nd_huy` có lý do (hồ sơ 0003237: trình 28/12, 29/12 vẫn 02). Màn TPAX hiện `#divNoiDungHuyHoSo` "Nội dung hủy hồ sơ: …".
- Sau duyệt: `ho_so.nsd_huy`, `ten_nsd_huy`, `ngay_huy_hs` (yyyymmdd), `ngay_huy_hthi`.
- Hoàn tác có trên TPAX, do người duyệt làm: "đã xóa phê duyệt hủy hồ sơ" (0003463, 0003361, 0002444) và "Trả lại hồ sơ soát xét - Trình duyệt huỷ hồ sơ" (0001862). App không làm hoàn tác.
- Đã thấy trình hủy ở 02, 03, 04, 05, 06 và cả sau Duyệt PASC (07). App chỉ hiện nút ở 02 tới 07.

## App

- Nhãn trạng thái ở thẻ đầu hồ sơ bấm được ở 02 tới 07. Bảng Trạng thái có mục "Thao tác khác > Trình hủy hồ sơ" (đỏ) ở cuối. Bước không lùi/tiến được (02, 03, 07) chỉ hiện trạng thái hiện tại.
- Bảng Trình hủy: biển số, số hồ sơ, trạng thái; ghi rõ "Hồ sơ chưa hủy ngay"; lý do bắt buộc 5 tới 200 ký tự; 5 lý do hay dùng; nút đỏ. Bấm thì hỏi lại (askDel, nút "Quay lại" / "Trình hủy", trích lý do).
- Gửi lệnh `case_cancel` với `changes = {nd, from, so_id}`; chờ tối đa 120 lần × 1,5 giây.
- Chờ duyệt hủy: `nd_huy` có, trạng thái khác 17, và dòng nhật ký hủy mới nhất là lần trình (không phải xóa phê duyệt / trả lại). Khi đó nhãn ghi "Chờ duyệt hủy", dưới thẻ đầu có thẻ lý do + người trình + giờ; nút trình hủy ẩn.
- Mã: khối b456 trong `tasco-tpax-claims.js` (hyPend, hyCan, hyPaint, hySheet), CSS `.tp-hy-*`. Test `tests/tpax-trinh-huy.test.cjs`.
- Migration `20261231040000_tpax_jobs_kind_case_cancel.sql` (thêm `case_cancel`).

## Lời giao cho máy trung gian (extension trên DESKTOP-C297LUE, D:\TPAX-Tro-ly-extension-v1.35.72\extension)

Thêm lệnh tpax_jobs `case_cancel`: trình hủy MỘT hồ sơ TPAX theo lý do app gửi.

Lệnh app gửi: `kind='case_cancel'`, `so_hs`, `changes = { nd: "<lý do 5–200 ký tự>", from: "TPAX/TTHS/0x", so_id: <số> }`.

Cần làm:
1. Đọc trước (không ghi): tìm hồ sơ theo `so_hs`/`so_id`, đọc `ma_trang_thai` và `ho_so.nd_huy` thật trên TPAX.
   - Trạng thái khác `from` → `error` "Trạng thái trên TPAX đã đổi sang …, chưa gửi gì."
   - Đã là TTHS/17 → `error` "Hồ sơ đã hủy trên TPAX."
   - `nd_huy` đã có và nhật ký mới nhất là "Trình phê duyệt hủy hồ sơ" → `done` "Hồ sơ đã được trình hủy trước đó, đang chờ duyệt." (không gửi lần hai).
2. Tìm đúng hàm/API mà nút `#btnLuuHuyHoSo` gọi (đọc mã trang hồ sơ giám định, mở DevTools Network khi chỉ MỞ hộp, không gửi). Ưu tiên gọi đúng API đó với `ma_doi_tac`, `so_id`, `nd` như hộp `#modalHuyHoSo`. Nếu chỉ làm được qua giao diện: mở màn hồ sơ, kiểm `#btnHuyHoSo` hiện và bấm được (không thì `error` "TPAX không cho trình hủy ở bước này hoặc tài khoản không có quyền. Chưa gửi gì."), mở hộp, điền `nd`, bấm `#btnLuuHuyHoSo` đúng một lần.
3. Đọc lại sau khi gửi: `ho_so.nd_huy` bằng lý do vừa gửi, hoặc nhật ký có "Trình phê duyệt hủy hồ sơ do: <lý do>". Đúng thì `done` "Đã trình hủy hồ sơ, chờ lãnh đạo duyệt."; TPAX báo lỗi thì `error` nguyên văn thông báo của TPAX + " Chưa hủy.". Mất mạng giữa chừng thì đọc lại, KHÔNG gửi lần hai.
4. Không bấm "Trình từ chối", không bấm phê duyệt hay xóa phê duyệt hủy, không đổi gì khác trên hồ sơ.
5. Ghi `tpax_claims.detail` mới (có `nd_huy`, `qua_trinh_xu_ly`) như lần đồng bộ chi tiết bình thường để app thấy "Chờ duyệt hủy".

Ràng buộc bắt buộc:
- KHÔNG sửa, đăng ký lại hay gỡ gia-han-phien.js, không đụng dòng đăng ký của nó trong manifest.json.
- Không thử trên hồ sơ thật. Muốn thử thì nhờ anh chọn một hồ sơ được phép hủy và tự bấm duyệt sau.
- Tăng số phiên bản manifest.json; `node --check` từng file JS đã sửa, `JSON.parse` manifest.
- Cập nhật cùng thay đổi sang I:\TPAX-Tro-ly-extension-v1.35.72 nếu ổ I: đang kết nối.
- Xong thì nhắc: brave://extensions bấm Tải lại ở extension TPAX, rồi F5 tab claim.tpax.vn.
