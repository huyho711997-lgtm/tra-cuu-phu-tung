# Cấp duyệt trên danh sách hồ sơ (b235, extension 1.35.126)

- Nguồn: `CarClaimCommon/laythongtinduyethoso` → `ls_trinh_duyet` (chỉ đọc). `cap_phe_duyet` là level, `trang_thai` C chưa duyệt / D đã duyệt, `phe_duyet` = 1 là cấp cuối. Cùng một lần trình thì trùng `loai`, `lan_trinh`, `ngay_trinh`. Cấp nhỏ nhất còn dòng C là cấp đang giữ hồ sơ.
- Extension `cap-duyet.js` chạy cuối mỗi lượt đồng bộ danh sách (5 phút một lần, và ngay sau khi duyệt / trả từ app), ghi `tpax_claims.duyet` khi có thay đổi, xóa về null khi hồ sơ hết chờ duyệt. Không tính Chờ duyệt ĐNTT.
- App: `capDuyet`, `capHtml` trong `tasco-tpax-claims.js`; gõ "lv3" vào ô tìm để lọc hồ sơ đang chờ LV3.
