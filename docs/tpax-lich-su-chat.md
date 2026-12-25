# Lịch sử & chat hồ sơ (b227, extension 1.35.125 trở lên)

Đầu trang hồ sơ, cạnh nút ba chấm, có hai nút **Lịch sử** và **Chat hồ sơ** (số tin mới của người khác tính từ lần xem cuối trên máy này).

| Lệnh `tpax_jobs` | Việc làm | TPAX |
|---|---|---|
| `claim_log` | Chỉ đọc, lưu `tpax_catalog` k=`ls:<số hồ sơ>` | `CarInvestigation/getlistprocessing`, `CarClaimCommon/lietKeNoiDungTraoDoi`, `lietKeDanhSachCanBoTraoDoi` |
| `claim_file` `{want:[[bt,stt,tên]]}` | Chỉ đọc, lấy ảnh / tệp vào kho riêng `tpax-chat`, tự xóa sau 7 ngày | `CarClaimCommon/xemTepTraoDoi` `{so_id, nv, bt, stt}` |
| `claim_chat` `{text, files:[{p,n}]}` có tệp | Gửi tin kèm tối đa 5 tệp, 10 MB mỗi tệp | `CarClaimCommon/guiTepTraoDoi` (FormData, `file0…`, `files` là mô tả) |
| `claim_chat` `{text}` | Gửi một tin rồi đọc lại xác nhận, không gửi lần hai | `CarClaimCommon/nhapNoiDungTraoDoi` `{nd, so_id, nv}` |

- Tin gửi đi mang tên tài khoản TPAX đang đăng nhập trên máy trung gian.
- TPAX để trống `hanh_dong` nên app phân nhóm lịch sử theo nội dung (`KIND` trong `tasco-tpax-log.js`).
- Chat đọc tối đa 300 tin mới nhất. Đang xem chat thì 45 giây đọc lại một lần, tối đa 20 lần.
- Không chắc tin đã tới TPAX: app báo "Chưa rõ" và không mời gửi lại.
- Tin: `bt` là mã, `ngay` 14 số, `ma_nsd`/`ten_nsd` người gửi, `file_dinh_kem` là chuỗi JSON `[{ten, duong_dan}]`. TPAX trả tin cũ trước nên phải xin đủ số dòng (đọc `components/CarClaimCaseChat.js` ngày 25/12/2026).
- Mã extension: `case-log-jobs.js`.
