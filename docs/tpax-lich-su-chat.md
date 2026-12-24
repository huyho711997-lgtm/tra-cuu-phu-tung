# Lịch sử & chat hồ sơ (b227, extension 1.35.124)

Đầu trang hồ sơ, cạnh nút ba chấm, có hai nút **Lịch sử** và **Chat hồ sơ** (số tin mới của người khác tính từ lần xem cuối trên máy này).

| Lệnh `tpax_jobs` | Việc làm | TPAX |
|---|---|---|
| `claim_log` | Chỉ đọc, lưu `tpax_catalog` k=`ls:<số hồ sơ>` | `CarInvestigation/getlistprocessing`, `CarClaimCommon/lietKeNoiDungTraoDoi`, `lietKeDanhSachCanBoTraoDoi` |
| `claim_chat` `{text}` | Gửi một tin rồi đọc lại xác nhận, không gửi lần hai | `CarClaimCommon/nhapNoiDungTraoDoi` `{nd, so_id, nv}` |

- Tin gửi đi mang tên tài khoản TPAX đang đăng nhập trên máy trung gian.
- TPAX để trống `hanh_dong` nên app phân nhóm lịch sử theo nội dung (`KIND` trong `tasco-tpax-log.js`).
- Chat đọc tối đa 300 tin mới nhất. Đang xem chat thì 45 giây đọc lại một lần, tối đa 20 lần.
- Không chắc tin đã tới TPAX: app báo "Chưa rõ" và không mời gửi lại.
- Tên trường của tin nhắn nằm trong mẫu HTML của TPAX nên extension nhận nhiều cách đặt tên. Không nhận ra thì ghi `keys` (tên trường) vào bản lưu để cập nhật.
- Mã extension: `case-log-jobs.js`.
