# Duyệt hồ sơ bồi thường / bảo lãnh (b232)

Bước 08 (Chờ duyệt HSBT) và 10 (chờ duyệt bảo lãnh) mở màn soát chứng từ trong tab Duyệt. Bước 06 (Chờ duyệt PASC) giữ nguyên màn Duyệt giấy tờ + Duyệt giá.

- `tasco-tpax-hsbt.js`: phần tính, không gọi mạng. `isClaim` nhận loại tờ trình, `docs` gộp chứng từ, `checks` đối chiếu điều kiện, `aiCompare` so AI với TPAX, `verdict` kết luận, `expect` số tiền để extension so khớp.
- `tasco-tpax-claims.js`, khối b232: `hsHtml` màn hình, `hsAi` AI đối chiếu, `hsApprove` bảng quyết định. Trả hồ sơ và Zalo dùng chung `dgReturn`, `dgZalo`.
- Đánh giá chứng từ lưu chung `tpax_catalog` k=`dgd:<so_hs>` (mã giấy tờ ngoài danh sách cũ là `x<số GTTL>`). Kết quả AI lưu k=`hsai:<so_hs>`.
- Giấy tờ 40, 41, 42, 43, 59, 60 (hợp đồng, nghiệm thu, hóa đơn, quyết toán, thu hồi) chỉ có sau khi sửa xe: hiện riêng, không chặn duyệt.
- TPAX chỉ trả 30 dòng nhật ký mới nhất: không thấy dòng duyệt phương án trong nhật ký đầy 30 dòng thì báo "chưa thấy", không kết luận là thiếu.
- Giá không sửa ở bước này. Lệnh gửi máy trung gian: `dg_load`, `dg_approve`, `dg_return` (extension từ 1.35.122), không có lệnh mới.
- Còn thiếu / chưa hợp lệ / chưa soát thì phải bật "Tôi đã xem, vẫn duyệt" mới bấm duyệt được.
- Ảnh hiện trường (GTTL/51, ảnh loại Toàn cảnh `TC`) có mục riêng, đứng trước Ảnh tổng thể. `ho_so.hien_truong` = D mà chưa có ảnh thì nhắc, không chặn; = K thì chỉ hiện khi có ảnh (b234).
- Đánh giá chứng từ mở suốt lúc hồ sơ còn chờ duyệt (08/10), kể cả khi người dùng đã duyệt cấp phối hợp; rời bước chờ duyệt thì chỉ xem (b235).
