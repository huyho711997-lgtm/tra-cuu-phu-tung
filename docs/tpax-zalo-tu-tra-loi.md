# Bot Zalo nấc 2: tự trả lời gara hỏi trạng thái hồ sơ (b459)

App KHÔNG tự gửi. Máy trung gian (extension `gara-hoi.js` + `gara-send-jobs.js`) quyết định, app chỉ hiện giờ hẹn, lý do chờ và cho người duyệt huỷ / gửi ngay.

## Dữ liệu (đã áp lên Supabase yxwmcpoklxpzlikxojez, migration 20261231170000)
- `tpax_zalo_cfg`: `tu_tra_loi` (mặc định **false**), `tu_chac` (90), `tu_kem_tep` (true), `tu_nghi_phut` (30), `tu_bat_luc` (app ghi lúc bật). Cột cũ `ev_tien_do` bỏ, không dùng.
- `tpax_zalo_hoi`: `tu_gui_luc` (máy trung gian hẹn giờ tự gửi), `tu_huy` (app ghi true khi người duyệt huỷ).
- `ai` (jsonb, máy trung gian ghi) thêm: `chac` (0–100, GPT tự chấm), `ly_do_cho` (câu ngắn khi cổng không đạt, ví dụ "tin có hỏi số tiền").
- Lệnh gửi: `tpax_jobs` kind `guarantee_send`, `changes = {traloi:id, text, tep, auto:1, chac, ...(tep đủ 2 thì gara:1)}`. App hiện dấu "Tự trả lời · AI chắc X%" từ `changes.auto`.

## Cổng an toàn
Hàm `autoGate(v)` trong `tasco-tpax-chat.js` là nguồn duy nhất. Máy trung gian chép nguyên hàm (cùng `statusWords`, `MONEY`, `COMPLAIN`, `PROMISE`, `plateKey`, `fold`, `time`, `READY`) để quyết định. Chỉ cần một điều kiện không đạt là chờ người duyệt:
1. `auto_gui` và `tu_tra_loi` bật; tin đến sau `tu_bat_luc` và chưa quá 1 ngày.
2. `ai.y_dinh` là `tien_do` hoặc `duyet_gia`; tin không có ảnh, không hỏi tiền, không phàn nàn.
3. Biển số có trong chữ của tin, khớp đúng hồ sơ `so_hs` và biển số hồ sơ.
4. Không `loi/bo/can_anh/gap`; hồ sơ ở bước bot được nói (chờ/đã giám định, chờ/đã duyệt PASC, đã duyệt bảo lãnh). Bước khác để người trả lời.
5. `ai.chac >= tu_chac`.
6. Câu soạn có biển số, không có số tiền hay con số nào khác, không hứa thời gian, nói đúng bước hồ sơ.
7. Kèm tệp 08+14 chỉ khi đã duyệt bảo lãnh, `tu_kem_tep` bật, AI muốn gửi tệp và gara chưa nhận (chưa có lệnh `gara:1` thành công).
8. Nghỉ `tu_nghi_phut` giữa 2 lần tự trả lời cùng chat; tổng tin tự gửi trong ngày (báo trước + tự trả lời) dưới `toi_da`.

## Luồng trên máy trung gian
1. GPT đọc tin như hiện nay, thêm `chac` vào JSON. Chạy `autoGate` với `recent` lấy từ `tpax_jobs` (changes.auto) và `sentGara`.
2. Đạt: ghi `tu_gui_luc = max(now + cho_phut, giờ bắt đầu khung giờ kế tiếp)`. Không đạt: ghi `ai.ly_do_cho`.
3. Đến giờ: đọc lại tin, cfg và hồ sơ. Gửi chỉ khi tin vẫn `moi`, `tu_huy=false`, cfg vẫn bật, trong khung giờ, chưa có lệnh `traloi` cho tin đó, và chạy lại `autoGate` vẫn đạt (hồ sơ không đổi bước). Rồi chèn lệnh như trên.
4. Giai đoạn thử: người nhận vẫn là "Tài khoản chính", không gửi gara thật.

App cần extension ≥ 1.35.214 mới cho bật công tắc (`TU_EXT`).
