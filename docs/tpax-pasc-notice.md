# Thông báo hồ sơ mới chờ duyệt PASC
- Dùng cùng bộ Web Push Spark và logo TASCO như thông báo hoàn thành giám định từ xa.
- Sau lần đồng bộ TPAX **thành công**, extension gửi trạng thái tối thiểu qua loopback 127.0.0.1 trên cùng máy trung gian. Không gửi token, ảnh, tên khách hàng hoặc thông tin hợp đồng. Khóa ghép nối sinh cục bộ, không commit.
- Chỉ báo khi vào đúng trạng thái "Chờ duyệt PASC", kể cả trình lại sau trạng thái khác; lần chạy đầu/đổi phạm vi lấy mốc im lặng. Không báo lặp khi đồng bộ hoặc khởi động lại. Nếu hồ sơ mất khỏi danh sách rồi xuất hiện lại vẫn cùng trạng thái, không gửi lặp. Chỉ báo trong phạm vi đồng bộ đang chọn.
- Thông báo chứa biển số, gara và mã tham chiếu mờ; khi bấm, app tìm đúng hồ sơ trong danh sách đã đăng nhập và mở Duyệt giá. Lịch sử chuông sử dụng cùng cơ chế đã có.
- Độ trễ phụ thuộc chu kỳ đồng bộ TPAX (thường 5 phút). Cần máy trung gian đang chạy và iPhone đăng ký Web Push như trước. Không cần Firebase Blaze.
## Cài đặt
1. Với luật Firebase sản xuất đã duyệt, chạy `node server/case-web-push/windows/tpax-pasc-rules.cjs rules.json > rules.new.json`, kiểm tra diff chỉ thêm enum `tpax_pasc` tại `caseNoticeInbox/$uid/items/$id/kind/.validate`. Không đổi quyền đọc/ghi. Chỉ áp dụng sau khi chủ tài khoản đồng ý.
2. Cập nhật bộ gửi hiện có và cài extension trên máy trung gian bằng `tools/tpax-pasc/install.ps1 -Extension <thư mục extension 1.35.98>`. Bản sao lưu tự tạo; khóa được tạo tại Windows LocalAppData, không đưa lên GitHub.
3. Khởi động lại tác vụ TASCO Web Push (Spark); reload extension. Kiểm tra log "Đang chờ trạng thái PASC từ extension", đợi đồng bộ bình thường để lấy mốc. Không tạo hồ sơ giả trên TPAX, không sửa trạng thái hồ sơ thật để kiểm thử.
## Soát giấy tờ trước khi báo và số tiền đang trình (b410)
- Extension 1.35.176 trở lên: hồ sơ mới chờ duyệt LV2 (PASC, HSBT, bảo lãnh) được soát giấy tờ trước, lưu tpax_catalog k='soat:'+so_hs, rồi mới gửi danh sách cho bộ gửi. Quá 20 phút chưa soát xong vẫn báo, ghi rõ chưa soát xong.
- Danh sách loopback có thêm buoc, tien, nguoi (người bấm trình, tpax_claims.duyet.nguoi), soat {hop_le, can_soat, xong}. Thiếu hoặc sai kiểu thì thông báo như cũ.
- Tin đẩy: tasco-case-notice.js pascPush kèm số tiền ở cuối ô gara để điện thoại còn service worker cũ vẫn hiện (b411).
- Chuông: ghép bước duyệt, số tiền, kết quả soát và gara vào ô garage (tối đa 110 ký tự, không đổi Firebase Rules), tasco-case-inbox.js tách lại khi hiện.
- Màn hồ sơ, tab Duyệt: tasco-tpax-soat.js hiện kết quả để tham khảo, không chặn duyệt. Kết quả của lần trình trước không hiện.
- b431: soát lại theo yêu cầu. Thẻ soát có hàng "Soát lại", nút AI soát toàn bộ giấy tờ cũng gửi kèm: app tạo lệnh tpax_jobs kind='soat_lv2' (changes {trinh, force:true}), extension chạy lại đúng hàm soát với luật hiện hành, ghi đè soat:<so> cùng định dạng, không gửi lại thông báo hồ sơ mới. App chờ tối đa 12 phút, đọc soat:<so> mỗi 5 giây; mở lại hồ sơ khi lệnh còn chạy thì chờ tiếp lệnh đó. Cần migration 20261230010000_tpax_jobs_kind_soat_lv2.sql.
