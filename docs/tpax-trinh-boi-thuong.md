# Trình bồi thường / bảo lãnh từ app (b311)

Sau khi duyệt phương án sửa chữa, tab **Duyệt** của hồ sơ có thẻ mở màn trình:

| Trạng thái | Trình | Loại trình TPAX |
|---|---|---|
| 07 Đã duyệt PASC | Bồi thường, hoặc bồi thường kèm bảo lãnh | `XE_TRINH_DUYET_BOI_THUONG` |
| 09 Đã duyệt HSBT | Bảo lãnh (hồ sơ 1 xe) | `XE_TRINH_DUYET_BAO_LANH` |

- App: `tasco-tpax-trinh.js`. Lệnh `tpax_jobs`: b316: nút trình nằm ở tab Làm PASC (thẻ gộp `pascCard`). `bt_load` (chỉ đọc, ghi `tpax_catalog` k=`bt:<so_hs>`), `bt_save`, `bt_submit`.
- b314 (extension 1.35.143): ở bước trình bồi thường, sửa được số vụ, miễn thường/vụ, khấu hao, giảm trừ + nguyên nhân
  (`layHangMucLHNV` → `luuChiTietGiamTruTheoQTBH` → `tinhPABoiThuong` → `luuPABoiThuong` → đọc lại). Khóa khi có thuế, bồi thường bằng tiền, nhiều nghiệp vụ.
- Extension 1.35.141: `bt-trinh-jobs.js`. Gói gửi theo `CarCompensation.js` + `ModalTrinhDuyetService.js` của TPAX.
- An toàn: đọc lại trước khi trình, so dấu vân tay số liệu và số tiền người dùng đã xác nhận; đang chờ duyệt thì không trình;
  mất mạng giữa chừng thì không gửi lần hai; không duyệt hộ.
- Chưa hỗ trợ (làm trên TPAX): trình từ chối, hủy trình, trình bảo lãnh hồ sơ từ 2 xe, xem trước tờ trình.
- Chưa trình thử trên hồ sơ thật. Lần đầu hãy đối chiếu trên TPAX.
