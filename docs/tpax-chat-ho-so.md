# Lệnh claim_chat: Gửi vào chat hồ sơ (b152)

App mobile (Duyệt giá / Duyệt giấy tờ, hộp Gửi Zalo) có nút **Gửi vào chat hồ sơ**. Bấm nút sẽ tạo một lệnh trong `tpax_jobs`:

- `kind`: `claim_chat`
- `so_hs`: số hồ sơ đang mở (ví dụ `TPAX/XCG-01/2026/0008958`)
- `changes`: `{ "text": "<nội dung tin, tối đa 3000 ký tự>" }`

## Việc cần làm

1. Chạy migration `supabase/migrations/20261222200000_tpax_jobs_kind_claim_chat.sql` để bảng nhận loại lệnh mới.
2. Extension ở máy trung gian xử lý lệnh `claim_chat` giống nút "Gửi vào chat hồ sơ" đã có trong hộp "Gửi người trình qua Zalo": mở hồ sơ theo `so_hs`, điền `changes.text` vào khung chat, bấm gửi.
3. Trả kết quả như các lệnh khác: `status: 'done'` kèm `result.msg`, hoặc `status: 'error'` kèm lý do. App hiển thị đúng `msg` đó.

Extension cũ chưa có lệnh này sẽ trả "bản cũ, chưa hỗ trợ", app báo lại cần cập nhật extension.
