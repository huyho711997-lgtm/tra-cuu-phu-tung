# Duyệt giá trên app (b134)

Tab **Duyệt giá** (khoá `duyet`) trong màn chi tiết hồ sơ TPAX của mobile.html. Làm lại đúng **Khung duyệt giá** của extension TPAX
(duyet-gia.js, dg-api-page.js, kho-gia-cloud.js), theo bản mô tả đọc từ mã extension 1.35.88 ngày 22/12/2026.
Tab **Làm PASC** (khoá `pasc`) là tính năng khác và giữ nguyên.

- Công thức thuần: `tasco-tpax-dg.js` (`TascoTpaxDg`), có test `tests/tpax-dg.test.cjs`.
- Giao diện: khối "b134" trong `tasco-tpax-claims.js`, kiểu `.tp-dg-*` trong `tasco-tpax-claims.css`.
- Lệnh: `dg_load`, `dg_save`, `dg_approve`, `dg_return` (migration `20261222120000_tpax_jobs_kind_dg.sql`, đã áp lên Supabase).

## Chức năng

| # | Khung duyệt giá (extension) | Trên app | Cần extension |
|---|---|---|---|
| 1 | Đọc tờ trình đang chờ duyệt: hạng mục, tiền đề xuất / duyệt 3 cột V.tư, N.công, Sơn | Nút "Đọc tờ trình từ TPAX", "Tải lại" | `dg_load` |
| 2 | Tổng đề xuất, tổng duyệt, chênh lệch, giảm giá (theo cột), khấu hao, giảm trừ, khấu trừ miễn thường (số vụ × mức/vụ), thuế, số tiền bồi thường, đối chiếu số TPAX đang lưu | Thẻ đầu tab và khung tổng (b136) | — |
| 3 | Lọc Tất cả / Phụ tùng / Nhân công / Sơn, chỉ dòng đã chỉnh | Có | — |
| 4 | Sửa tiền duyệt từng cột, không vượt đề xuất (cắt ở cột đang gõ trước) | Có | — |
| 5 | Giảm % từng cột (tỷ lệ riêng của dòng thắng tỷ lệ chung), gửi TPAX làm tròn 1 chữ số | Có | — |
| 6 | Giảm nhanh 5/10/15/20% cả ba cột, bấm lại thì bỏ | Có | — |
| 7 | Giảm giá gõ tay thành tỷ lệ đều | Có | — |
| 8 | Khấu hao % chỉ khi Thay thế, tính trên V.tư sau giảm; "còn lại" không trừ khấu hao | Có | — |
| 9 | Đổi phương án Thay thế ⇄ Sửa chữa, cảnh báo phương án không khớp tiền | Có | — |
| 10 | Giá kho: đúng tên, hãng, hiệu, năm, lọc chính hãng; 50 dòng mới nhất; trung vị bỏ giá lệch >50% khi ≥3 mẫu; đánh dấu giá cũ >6 tháng; áp chỉ V.tư, hỏi trước | Có (đọc `lich_su_bao_gia` trực tiếp) | — |
| 11 | Duyệt dòng (khoá, sang dòng kế), Mở khoá, Tiếp theo, Reset dòng, Reset giá | Có | — |
| 12 | Trả lại dòng kèm ghi chú | Có (ghi trên app, đưa vào tin Zalo) | — |
| 13 | Số vụ theo nhóm quyền lợi / đối tượng | Có, ghi khi Hoàn tất | trong `dg_save` |
| 14 | Lưu phần đang duyệt, báo khi TPAX đổi giá ở dòng đã sửa (Giữ giá của tôi / Lấy giá mới) | Có (`tpax_catalog` k=`dgw:`+so_hs) | — |
| 15 | Gửi Zalo tóm tắt + giấy tờ thiếu | Có | — |
| 16 | Hoàn tất: bảng cũ/mới, xem trước, lưu theo nhóm, đọc lại đối chiếu | Có | `dg_save` |
| 17 | Duyệt hồ sơ với ý kiến, chọn loại duyệt (phương án / kèm bồi thường, bảo lãnh / bồi thường kèm bảo lãnh), gửi bảo lãnh sau khi duyệt | Có (b136) | `dg_approve`, `guarantee_send` |
| 18 | Trả hồ sơ kèm lý do | Có | `dg_return` |

Chưa làm vì bản mô tả bị cắt sau mục 7.6, không đủ chi tiết: "Duyệt nhanh theo barem", "Trả lại toàn bộ".

## Hai điều cần biết

1. Mã extension hiện **không điền ô "Đồng ý phê duyệt"**: nút Duyệt chỉ bấm `#btnDuyet`. App gửi `y_kien`, extension phải tự điền ô ý kiến trước khi bấm.
2. **Chưa biết endpoint Duyệt / Từ chối** của tờ trình. Cần bắt gói tin (DevTools > Network) một lần bấm Duyệt và một lần Từ chối trên TPAX rồi mới viết `dg_approve` / `dg_return` bằng API. Trước khi có, chỉ được làm bằng cách điền ô và bấm nút trên trang, như extension đang làm.

## Lệnh cho extension

Mọi lệnh: bảng `tpax_jobs` (`kind`, `so_hs`, `changes`), trả `status` `done` / `error` / `conflict` và `result` là câu tiếng Việt ngắn.
Gọi TPAX theo quy ước của Khung duyệt giá: POST claim.tpax.vn, thành công khi `state_info.status==='OK'`, dữ liệu ở `data_info`.

### `dg_load` — đọc tờ trình

`changes: {}`. Làm đúng thứ tự của Khung duyệt giá:
1. `Liet_ke_trang` (pm:'PD', so_hs) → `so_id`, `bt`, người trình.
2. Song song: `/Manager/Approved/Liet_ke_chi_tiet` (hang_muc[]), `/CarClaim/CarCompensation/xemBangGiaChiTiet` (vcx, chi_phi, tong_hop),
   `/CarClaim/CarClaimCommon/xemToanBoThongTinHoSoBoiThuong` (nơi sửa từ hạng mục loại TT).
3. `/Manager/Approved/LayChiTietTinhToan` → ls_duyet, ls_duyet_ct, ls_duyet_pt_ad_thue_mien_thuong, ls_duyet_ttoan.

Ghi `tpax_catalog` (upsert theo `k`) `k='dg:'+so_hs`, `v`:
```json
{"at":"ISO","so_hs":"…","so_id":"…","bt":"…","nguoi_trinh":"email","ten_nguoi_trinh":"…",
 "hang_muc":[/* Liet_ke_chi_tiet.data_info.hang_muc nguyên dạng */],
 "bang_gia":{"vcx":{},"chi_phi":[],"tong_hop":{}},
 "tinh_toan":{"ls_duyet":{},"ls_duyet_ct":[],"ls_duyet_pt_ad_thue_mien_thuong":[],"ls_duyet_ttoan":[]},
 "noi_sua":[{"hang_muc":"…","lh_nv":"…","so_id_doi_tuong":"…","chinh_hang":"C|K"}]}
```
App dùng các trường: hang_muc, ten_hang_muc, lh_nv, so_id_doi_tuong, stt, thay_the_sc, muc_do_ten, tien_vtu_dx, tien_nhan_cong_dx, tien_khac_dx,
tien_vtu_duyet, tien_nhan_cong_duyet, tien_khac_duyet, tien_giam_gia, tien_gd; ls_duyet_ct: tl_giam_gia_vtu, tl_giam_gia_nhan_cong, tl_giam_gia_khac, pt_khau_hao, bt, bt_bao_gia;
vcx: pt_giam_gia_vtu, pt_giam_gia_nhan_cong, pt_giam_gia_khac, pt_khau_hao, tien_khau_hao; ls_duyet.ngay_duyet, nsd_duyet(_ten).
Không có tờ trình chờ duyệt thì `error` với câu "Hồ sơ không có tờ trình chờ duyệt."

### `dg_save` — Hoàn tất (xem trước + lưu theo nhóm + đọc lại)

```json
{"so_id":"…","bt":"…",
 "lines":[{"hm":"…","lh_nv":"…","so_id_doi_tuong":"…","name":"…","pa":"T|S","a":{"vt":0,"nc":0,"son":0},"d":0,"tl":{"vt":10,"nc":0,"son":0},"kh":20}],
 "soVu":[{"lh_nv":"…","so_id_doi_tuong":"…","so_vu":2}],
 "expect":{"tong_duyet":0,"tong_giam":0}}
```
- Chỉ có dòng đã duyệt trên app và có đổi. `tl` chỉ có khi % đổi; `kh` chỉ có khi khấu hao đổi và là Thay thế.
- Chạy đúng `previewDuyet` rồi `saveDuyet` của extension: đọc lại GetQuoteLines, **dừng nếu `ls_duyet.ngay_duyet` đã có**; ghi theo nhóm (lh_nv, so_id_doi_tuong):
  `LuuChiTietTinhToanGiamGia` khi % đổi, `LuuChiTietTinhToan` với tien_vtu / tien_nhan_cong / tien_khac, bt_bao_gia, pt_khau_hao, miễn thường, so_vu; các dòng khác cùng nhóm giữ giá TPAX đang lưu.
- Đọc lại và so theo khoá `hang_muc|lh_nv|so_id_doi_tuong`. Lệch thì `conflict` kèm tên dòng lệch.
- Xong thì chạy lại phần đọc của `dg_load` để `dg:` khớp TPAX.

### `dg_approve` — duyệt tờ trình, chọn loại duyệt ngay trên app (b136)

```json
{"so_id":"…","bt":"…","y_kien":"Đồng ý phê duyệt",
 "loai_duyet":"pasc|pasc_bt_bl|bt_bl","loai_duyet_ten":"Duyệt phương án kèm bồi thường, bảo lãnh",
 "loai_trinh":"pasc|pasc_bt_bl|bt_bl|","loai_trinh_ten":"Trình phê duyệt giá khắc phục tổn thất kèm bồi thường, bảo lãnh",
 "expect":{"tong_duyet":4350000,"tien_bt":3415000}}
```
Người dùng không ngồi máy trung gian, nên app gửi luôn loại duyệt. Ba loại, đọc từ quá trình xử lý thật trên TPAX:

| `loai_duyet` | Tờ trình tương ứng (dòng "Trình …" trong quá trình xử lý) | Kết quả thấy trên TPAX |
|---|---|---|
| `pasc` | Trình phê duyệt giá khắc phục tổn thất | "Duyệt phương án khắc phục tổn thất: số tiền", trạng thái Đã duyệt PASC |
| `pasc_bt_bl` | Trình phê duyệt giá khắc phục tổn thất kèm bồi thường, bảo lãnh | "Duyệt bồi thường: số tiền", trạng thái Đã duyệt bảo lãnh |
| `bt_bl` | Trình phê duyệt chi phí bồi thường kèm bảo lãnh | "Duyệt bồi thường: số tiền", trạng thái Đã duyệt bảo lãnh |

App chỉ cho chọn loại nằm trong phạm vi đã trình (tờ trình kèm bồi thường, bảo lãnh thì chọn được đủ, hoặc chỉ duyệt phương án). Vai trò người duyệt
đọc từ `ls_duyet.phe_duyet` ("Duyệt chính" / "Phối hợp/kiểm tra") và hiện cho người dùng.

Extension phải: dừng nếu tờ trình đã duyệt; dừng nếu tổng duyệt hoặc tiền bồi thường TPAX khác `expect` (lệch quá 1 đ); chọn đúng loại duyệt trên màn phê duyệt TPAX
(ô chọn / nút tương ứng; **chưa biết control và endpoint, cần bắt gói tin**); nếu TPAX không có loại được chọn cho tờ trình này thì `error` và không bấm gì;
điền `y_kien` vào ô ý kiến (mã hiện tại không điền); rồi Duyệt. Trả về câu có loại duyệt và số tiền TPAX ghi nhận.

**Lỗi thực tế 22/12/2026 (hồ sơ TPAX/XCG-01/2026/0009723), b137:** extension trả `error` "Chưa duyệt: trên máy trung gian hãy mở màn Phê duyệt tờ trình
của hồ sơ này rồi bấm lại." (2 lần lúc 08:33), và trước đó "Đã bấm Duyệt nhưng TPAX chưa xác nhận (có thể đang chờ bấm xác nhận trên máy trung gian)" (07:38).
Người dùng không ngồi máy trung gian, nên `dg_approve` **không được đòi thao tác tay**. Extension phải:
- tự mở màn Phê duyệt tờ trình của đúng hồ sơ (`so_id`, `bt`) trong một tab claim.tpax.vn, đợi trang tải xong, hoặc gọi thẳng API duyệt khi đã bắt được gói tin;
- tự xử lý hộp xác nhận sau khi bấm Duyệt (chỉ hộp xác nhận của chính thao tác duyệt này), rồi đọc lại `LayChiTietTinhToan` thấy `ls_duyet.ngay_duyet` mới báo `done`;
- nếu không mở được màn hay không xác nhận được thì `error` với câu nói rõ đã dừng ở bước nào và TPAX đã ghi gì, không bảo người dùng làm gì trên máy.

App b137 đã diễn giải câu lỗi cũ thành câu đúng sự thật, chỉ ghi "có thể đã lưu một phần" khi lệnh lưu giá thật sự dừng giữa chừng, và có nút "Duyệt lại"
chỉ gửi lại `dg_approve` (không lưu giá lần nữa).

Nếu người dùng tích "gửi bảo lãnh", app gửi tiếp lệnh `guarantee_send` (đã có trong danh sách lệnh từ b131) sau khi `dg_approve` xong:
chạy đúng chức năng "Gửi bảo lãnh" của extension (Thông báo duyệt PASC + Bảo lãnh thanh toán cho cố vấn dịch vụ qua Zalo Web), bỏ đếm ngược vì đã xác nhận trên app.

### `dg_return` — trả hồ sơ

`{"so_id":"…","bt":"…","ly_do":"…","ly_do_ds":["Điều chỉnh phương án giá"]}`. `ly_do` bắt buộc. Điền vào ô ý kiến rồi Từ chối, như `rejectOnTpax` của extension.

Từ 2026-12-26 TPAX mở thêm hộp "Lý do từ chối" (ô `#ly_do_tu_choi_N`, nút `#btnXacNhanLyDoTuChoi`). `ly_do_ds` là đúng chữ các ô người duyệt đã chọn trên app; extension tick theo chữ rồi bấm nút trong hộp, thiếu hoặc không khớp thì đóng hộp và báo lỗi, không tự chọn hộ.
Máy trung gian cần chạy bản vá một lần: `node tools/tpax-tra-ho-so/install.cjs "<thư mục extension>"`.

## Lời giao — phiên Claude Code trên máy trung gian DESKTOP-C297LUE, làm 4 lệnh Duyệt giá

Thư mục: `D:\TPAX-Tro-ly-extension-v1.35.72\extension`.

1. Trước khi sửa, bắt gói tin một lần Duyệt và một lần Từ chối tờ trình trên claim.tpax.vn (người dùng tự bấm, trên hồ sơ thử), ghi lại endpoint và tham số vào báo cáo. Không bấm thay người dùng.
2. Thêm `dg_load`, `dg_save`, `dg_approve`, `dg_return` vào bộ nhận lệnh `tpax_jobs` theo mục "Lệnh cho extension" ở trên. Dùng lại đúng các hàm của Khung duyệt giá
   (đọc dữ liệu, previewDuyet, saveDuyet, rejectOnTpax); không viết lại công thức.
3. `dg_approve` phải tự mở màn Phê duyệt tờ trình và tự xác nhận, không đòi thao tác tay (xem "Lỗi thực tế 22/12/2026"). `dg_approve` phải điền ô ý kiến bằng `y_kien` và chọn đúng loại duyệt `loai_duyet` trước khi bấm Duyệt. Khi bắt gói tin, bắt cả màn chọn loại duyệt
   trên một tờ trình "kèm bồi thường, bảo lãnh" để biết control và tham số của từng loại.
4. Thêm `guarantee_send` (chạy chức năng Gửi bảo lãnh sẵn có, không đếm ngược).

Ràng buộc bắt buộc:
- KHÔNG sửa, đăng ký lại hay gỡ `gia-han-phien.js`, và không đụng dòng đăng ký của nó trong `manifest.json`.
- `dg_save` và `dg_approve` dừng khi tờ trình đã duyệt. `dg_save` dừng khi giá TPAX đã đổi so với lúc đọc.
- Chỉ máy trung gian đã chọn trong `tpax_relay` nhận lệnh. Không ghi khoá hay mật khẩu vào log.
- Tăng số phiên bản trong `manifest.json`. Kiểm tra cú pháp bằng `node --check` từng tệp JS đã sửa và `JSON.parse` manifest trước khi báo xong.
- Xong thì nhắc người dùng: `brave://extensions` bấm Tải lại ở extension TPAX, rồi F5 tab claim.tpax.vn.

## Duyệt giấy tờ (b138)

Khung duyệt giá của extension có ba tab: Thông tin hồ sơ, **Duyệt giấy tờ**, Duyệt giá. App đã có Duyệt giá; b138 thêm Duyệt giấy tờ
ngay trong tab Duyệt giá (công tắc "Duyệt giá / Duyệt giấy tờ").

- Danh sách: 9 giấy tờ bắt buộc của `giay-to-bat-buoc.js` (bằng lái, đăng kiểm, đăng ký, số khung, tem đăng kiểm, báo giá, giấy chứng nhận bảo hiểm,
  thông báo tai nạn, biên bản giám định), nhận theo tên tài liệu đã bỏ dấu, dùng chung danh sách với tab Giấy tờ của app.
- Mỗi giấy tờ: có / chưa có trên TPAX kèm ảnh (bấm để xem), nút Hợp lệ / Chưa hợp lệ (bấm lại để bỏ), ô ghi chú. Bằng lái có ghi chú nhanh
  "Chưa có bằng lái VNeID" (lựa chọn người dùng đã thêm ở extension).
- Lưu: `tpax_catalog` k=`dgd:`+so_hs. Theo bản mô tả, extension chỉ lưu đánh giá giấy tờ ở bản lưu của nó (cục bộ + bảng `tpax_review_sync`
  trên Supabase riêng của extension), **không có API ghi TPAX** cho phần này, nên app cũng không gửi lệnh nào lên máy trung gian.
- Dùng ở: cảnh báo khi Hoàn tất (giấy tờ chưa có, chưa hợp lệ kèm ghi chú) và tin Gửi Zalo.

Cần đọc thêm từ mã extension nếu muốn khớp 100%: bản mô tả bị cắt ở mục 8 (`docIssueDialog`: các lựa chọn khi còn giấy tờ chưa ổn),
`doc-groups.js` (gộp ảnh + PDF cùng tên), danh sách ghi chú nhanh của tab Duyệt giấy tờ (nếu có), và extension có đồng bộ hai chiều với app
được không (bảng `tpax_review_sync` nằm ở Supabase khác, app không đọc được).

## Lời giao C — phiên Claude Code trên máy trung gian DESKTOP-C297LUE, **chỉ đọc**: đồng bộ lịch sử duyệt (22/12/2026)

Mục đích: app điện thoại đọc và ghi cùng chỗ lưu lịch sử duyệt mà extension đang dùng (bảng `tpax_review_sync` trên dự án Supabase
có bảng `tpax_releases`), để duyệt giá và duyệt giấy tờ trên máy tính và điện thoại đồng bộ với nhau. Người dùng chọn giữ dự án Supabase cũ.

Thư mục: `D:\TPAX-Tro-ly-extension-v1.35.72\extension`. **Chỉ đọc, không sửa, không chạy, không gọi mạng.** Không mở, sửa, đăng ký lại hay gỡ
`gia-han-phien.js` và dòng đăng ký của nó trong `manifest.json`.

Đọc và ghi kết quả ra file `D:\TPAX-Tro-ly-extension-v1.35.72\MO-TA-DONG-BO-DUYET.md` (tiếng Việt), gồm:

1. **Dự án Supabase**: địa chỉ dự án (URL, mã dự án) mà phần đồng bộ duyệt dùng, file và dòng khai báo. Có khoá công khai (anon/publishable) thì
   chỉ ghi là "có, ở file X dòng Y", **không chép giá trị khoá** vào file mô tả.
2. **Đăng nhập**: cách extension đăng nhập Supabase cho phần đồng bộ (email/mật khẩu, mã gửi mail, phiên lưu ở đâu), `user_id` lấy từ đâu.
3. **Bảng `tpax_review_sync`**: các cột và kiểu, khoá chính / ràng buộc duy nhất, cách tạo `claim_code` (số hồ sơ nguyên dạng hay đã chuẩn hoá),
   các câu gọi REST (đường dẫn, tham số lọc, header `Prefer`, điều kiện `revision`), và quyền RLS nếu mã hay file SQL đi kèm có ghi.
4. **Định dạng `payload`** (`sync-core.js`, phần `snapshot`): cấu trúc đầy đủ cho phần giá từng hạng mục và phần giấy tờ, kèm một ví dụ JSON
   ngắn dựng từ mã (không lấy dữ liệu hồ sơ thật). Khoá định danh một hạng mục (theo `hang_muc`, `lh_nv`, `so_id_doi_tuong`, thứ tự?) và một giấy tờ.
5. **Gộp và xung đột** (`sync-core.js`, `merge`): hai máy cùng sửa thì gộp thế nào, mốc thời gian / `revision` từng mục, cách xử lý khi ghi bị từ chối.
6. **Khi nào đẩy lên / kéo về** (`sync-auto.js`, phần lưu và nạp bản duyệt trong `duyet-gia.js`: `loadClaim`, lưu sau 250ms, `tpaxDuyetGia`):
   chu kỳ, sự kiện kích hoạt, có dùng realtime không, giới hạn số hồ sơ.
7. Ghi chú những trường app cần mà `payload` không có (bản mô tả cũ nói thiếu `dk`, `kh`, `hm`, `noiSua`).

Báo xong khi file đã ghi; trích số dòng mã cho từng mục.

## Đồng bộ lịch sử duyệt với extension trên máy tính (b157)

Phần duyệt giá từng hạng mục và đánh giá giấy tờ giờ đồng bộ hai chiều giữa app điện thoại và Khung duyệt giá của extension.

- Nơi lưu: dự án Supabase riêng của extension (`gocjdqcxckxqibpylwcj`), bảng `public.tpax_review_sync`
  `(user_id, claim_code, payload, revision, updated_at)`, khoá `(user_id, claim_code)`, RLS chỉ đọc/thêm/sửa dòng của chính tài khoản. App **không** sửa schema, RLS hay dữ liệu cũ.
- Đăng nhập (b158): menu dấu 3 chấm của hồ sơ → "Đăng nhập đồng bộ máy tính" (đã đăng nhập thì mục này hiện email, bấm để đăng xuất); tab Duyệt giá chỉ hiện thông báo khi đồng bộ lỗi. Đăng nhập bằng đúng email + mật khẩu tài khoản đồng bộ của extension. Client Supabase riêng
  (`storageKey: tasco_tpax_review_sync_auth`), không đụng phiên đăng nhập chính của app, không lưu mật khẩu.
- Mã: `tasco-tpax-sync.js` (`TascoTpaxSync`, phần thuần + gọi Supabase), khối "b157" trong `tasco-tpax-claims.js`, test `tests/tpax-review-sync.test.cjs`.
- Định dạng (đọc từ dữ liệu thật 22/12/2026): `claim_code` = số hồ sơ TPAX; payload `{version:1,key,tpax,pasc,returnReason,lines,docs,reviewHistory?,priceChanges?,returnHistory?}`;
  dòng `{id,name,sub,pa,p,a,q,sourceA,d,d0,dr,src,ok,returned,returnNote?}` (tiền `{x,nc,vt,son}`, `pa` = "Thay thế"/"Sửa chữa");
  giấy tờ là **mảng** `{id:'img:<tên bỏ dấu>',name,kind,st:'ok'|'bad'|'',note}`.
- Ghép dòng: id dòng extension là chuỗi ngẫu nhiên, app ghép theo tên + mức độ (trùng thì theo thứ tự), rồi chỉ theo tên; giữ nguyên id.
  Giấy tờ: một mục app (vd Bằng lái xe) ứng với mọi giấy tờ extension cùng loại (mặt trước/sau, ảnh/pdf); có "chưa hợp lệ" ở một mặt thì app hiện chưa hợp lệ.
- Kéo về (b158, không cần bấm): khi mở hồ sơ, khi quay lại app, và khi đang mở tab Duyệt giá cứ 6 giây hỏi `revision` của hồ sơ, khác thì kéo về và báo "Đã cập nhật N mục vừa duyệt trên máy tính". Bỏ qua lượt hỏi khi đang mở bảng sửa / form hoặc đang gõ. b159: bảng đã thêm vào publication `supabase_realtime` (migration `tpax_review_sync_realtime` trên dự án extension, người dùng đồng ý 22/12/2026); app nghe `postgres_changes` lọc `user_id`, máy tính ghi hồ sơ đang mở thì kéo về ngay; lượt hỏi `revision` còn làm dự phòng (30 giây khi Realtime đang nối, 6 giây khi mất nối). Mục app chưa đổi lấy bản máy tính; cả hai cùng đổi thì bên sửa sau thắng.
- Đẩy lên: khoảng 1 giây sau mỗi lần sửa; chỉ ghi mục app đã đổi, giữ mọi khoá khác (lịch sử duyệt, thay đổi giá...), không thêm trường lạ;
  `PATCH ... revision=eq.<cũ>` với `revision+1`, xung đột thì kéo lại rồi ghi lại (tối đa 3 lần). Hồ sơ chưa có trên máy tính: app tạo dòng mới đúng định dạng.
- Chưa đồng bộ: số vụ, ghi chú lý do trả hồ sơ (`returnReason`), lịch sử duyệt (`reviewHistory`), nhật ký đổi giá (`priceChanges`) — app chỉ giữ nguyên các phần này.

## Tra kho giá tự động (b160)

- Mở tab Duyệt giá là app tự tra kho giá cho mọi hạng mục có V.tư, chạy nền 4 hạng mục cùng lúc, mỗi hạng mục một lần cho đến khi tải lại tờ trình.
- Cách khớp: tên hạng mục không phân biệt hoa thường, hãng + dòng xe theo khoá `_kgpt_ai_brand_key` / `_kgpt_ai_model_key` (chữ hoa, gộp khoảng trắng), năm sản xuất ±2.
  Trước b160 app so đúng chữ hoa thường và đúng tên dòng xe nên nhiều hạng mục báo "chưa có giá" dù kho có (ví dụ "Cản trước" và "CẢN TRƯỚC").
- Chọn mẫu: theo loại hàng của chính hạng mục (Chính hãng / Không chính hãng trên tờ trình), không có mẫu cùng loại thì dùng mọi loại. Bộ lọc nguồn bấm tay thì lọc chặt.
  Ưu tiên đúng năm sản xuất, không có mới nới ±1 rồi ±2 năm (ghi rõ trên màn hình). 50 báo giá mới nhất, trung vị bỏ giá lệch >50% như cũ.
- Giá kho của dòng = trung vị × số lượng. V.tư đang duyệt cao hơn quá 5% (và từ 10.000 đ) thì đánh dấu màu cam trên danh sách.
- Dòng tóm tắt trên danh sách: số hạng mục đã tra, có giá, cao hơn giá kho và tổng chênh. Nút "Áp giá kho" đổi V.tư các dòng đó về giá kho, hỏi trước, chỉ dòng chưa duyệt / chưa trả lại, chưa ghi TPAX cho đến khi Hoàn tất.
- Chưa đối chiếu với mã `kho-gia-cloud.js` của extension về: có nới năm không, có tự áp giá không, ngưỡng "cao hơn kho". Nếu cần giống hệt, nhờ phiên trên máy trung gian đọc (chỉ đọc) và ghi lại các điểm này.

## Điều kiện trạng thái (b222)

- Bản tờ trình `dg:<so_hs>` vẫn còn trên app sau khi hủy trình, nên quyền duyệt xét theo **trạng thái hồ sơ** (`dgStage`):
  `early` (01–05: chưa trình / đã hủy trình) khóa cả tab; `wait` (06, 08, hoặc tên "Chờ … duyệt" trừ ĐNTT) được duyệt; còn lại chỉ xem.
- Trước `dg_save`, `dg_approve`, `dg_return`, `dgGuard` đọc lại trạng thái trên Supabase; không còn chờ duyệt thì không gửi lệnh.
- Lùi trạng thái (`case_back`) nằm ở nhãn trạng thái trên thẻ đầu (`stChipHtml`, `stSheet`), thay cho thanh ở tab Thông tin.
- b223 / extension 1.35.121: `case_back` thêm bước `ket_thuc` (04 -> 05) gọi `CarInvestigation/endinspection` như nút "Kết thúc HSGĐ", rồi đọc lại xác nhận.

## Trình lại (b224 / extension 1.35.122)

- Mỗi lần trình TPAX cấp mã tờ trình (`bt`) mới. `dgLoad` so `at` của bản đọc với lệnh `pasc_submit`/`case_back` gần nhất; bản đọc cũ hơn (`st.stale`) thì khóa duyệt và tự `dg_load` một lần khi mở tab.
- Trình lại trực tiếp trên TPAX: lệnh báo không thấy tờ trình / khác tờ trình thì `dgGone` tự đọc bản mới, người dùng soát rồi bấm lại. Không tự duyệt lại.
- `dg_load` gửi kèm `loai`, `hanh_dong`. Loại duyệt: `pasc`, `pasc_bt`, `pasc_bl`, `pasc_bt_bl`, `bt`, `bt_bl`, `bl`; extension chọn nút theo `ma` trong `layPhamViDuyet`.
- `tpaxCaseApi.resolve(code, true)` bỏ qua bản nhớ 5 phút và tờ trình đang mở.

## b254: giảm trừ theo tỷ lệ
`pt_giam_tru` (ls_duyet_ct / vcx) là phần trăm trên (tiền duyệt − giảm giá − khấu hao). App tính lại số tiền theo giá đang duyệt; `dg_save` vốn gửi tỷ lệ này nên TPAX tự tính lại khi lưu.

## b256: duyệt giấy tờ ngay trên ảnh
Trình xem ảnh giấy tờ có nút "Duyệt" / "Chưa hợp lệ", dùng chung `dgd:` với danh sách Duyệt giấy tờ. Chỉ hiện khi hồ sơ đang chờ duyệt.

## Cảnh báo hồ sơ khi Hoàn tất (b266)

Màn "Hoàn tất duyệt giá" có khối **Cảnh báo hồ sơ** ở đầu, chia Nghiêm trọng / Lưu ý. Chỉ để người duyệt biết:
không chặn "Lưu & duyệt", không tự đổi giá hay giảm trừ, không ghi gì lên TPAX. Logic thuần: `TascoTpaxHsbt.dgAlerts` (tasco-tpax-hsbt.js), test `tests/tpax-dg-canh-bao.test.cjs`.
Thiếu dữ liệu thì không đoán: ghi vào dòng "Chưa đủ dữ liệu".

| Cảnh báo | Mức | Điều kiện | Nguồn |
|---|---|---|---|
| Không có hiện trường, thay thế phụ tùng nhưng chưa giảm trừ | Nghiêm trọng | `ho_so.hien_truong = K`, có dòng Thay thế còn tiền, tổng giảm trừ + giảm trừ lỗi = 0 (có giảm trừ nhưng dòng thay thế chưa áp thì Lưu ý) | tpax_claims.detail, tờ trình `dg:` (pt_giam_tru từng dòng, tong_tien_giam_tru) |
| Chưa nộp phí bảo hiểm | Nghiêm trọng | `thanh_toan_phi` có "Chưa TT phí" / "Chưa thanh toán" (đồng bảo hiểm: xét từng đơn vị). Nêu phải thu, đã thu, thời hạn TT. Phí thu sau ngày tổn thất: Lưu ý | ho_so.thanh_toan_phi |
| Khai báo muộn quá 5 ngày nhưng chưa giảm trừ 10% | Nghiêm trọng | (ngày thông báo − ngày xảy ra) làm tròn xuống > 5 ngày và giảm trừ < 10% của (tổng duyệt − giảm giá − khấu hao). Ngày thông báo trước ngày xảy ra: Nghiêm trọng | ho_so.ngay_tb, ds_vu_tt[0].ngay_xr |
| Hồ sơ trên 3 triệu chỉ khấu trừ 1 vụ | Lưu ý | Tổng duyệt > 3.000.000 đ và tổng số vụ khấu trừ (số đã sửa trên app nếu có) = 1 | ls_duyet_pt_ad_thue_mien_thuong.so_vu |
| TPAX có N vụ tổn thất nhưng khấu trừ ít vụ hơn | Nghiêm trọng | số vụ trong ds_vu_tt > số vụ khấu trừ | ds_vu_tt |
| Hợp đồng có khấu trừ nhưng chưa trừ / trừ thấp hơn mức mỗi vụ | Nghiêm trọng / Lưu ý | khau_tru = C, mien_thuong_hs > 0 | ho_so.khau_tru, mien_thuong_hs |
| Tổn thất ngoài thời hạn / trong 15 ngày đầu hiệu lực | Nghiêm trọng / Lưu ý | so ngày xảy ra với hieu_luc | ho_so.hieu_luc |
| Bằng lái, đăng kiểm, phạm vi bảo hiểm | Nghiêm trọng (thiếu thông tin bằng lái: Lưu ý) | dùng lại `checks()` của Duyệt hồ sơ bồi thường | ds_vu_tt |
| Bồi thường vượt số tiền bảo hiểm / tổng duyệt từ 75% giá trị xe | Nghiêm trọng / Lưu ý | so với ho_so.gia_tri (0 thì bỏ qua) | ho_so.gia_tri |
| Hạng mục V.tư cao hơn giá kho | Lưu ý | giá kho đã tải, V.tư > trung vị × SL quá 5% và từ 10.000 đ | lich_su_bao_gia |
| Xe có hồ sơ tổn thất khác, TPAX có cảnh báo | Lưu ý | lich_su_ton_that, canh_bao_nd | tpax_claims.detail |

## Hiệu ứng chờ duyệt (b267)

Bấm "Lưu & duyệt" (hoặc "Duyệt lại") hiện lớp phủ giống "Đang đồng bộ hồ sơ" (`tp-refresh-mask`, `tp-load-card`, `tp-load-orbit`), hàm `dgFx` trong tasco-tpax-claims.js.
Thẻ liệt kê từng bước sẽ làm: Lưu giá duyệt lên TPAX, loại duyệt đã chọn, Gửi bảo lãnh (nếu có). Mỗi bước có trạng thái chờ / đang chạy / xong / lỗi, kèm đồng hồ thời gian chờ.
Xong: dấu tích, câu máy trung gian trả về, tự đóng sau 1,8 giây. Lỗi: giữ lại với câu lỗi và nút Đóng. "Chạy nền" chỉ ẩn lớp phủ, lệnh vẫn chạy.
Dòng trạng thái trong tab quay icon và có vạch chạy; nút dưới đáy có hiệu ứng khi đang lưu, duyệt, gửi bảo lãnh. Lệnh gửi máy trung gian không đổi.

## Chỉ người duyệt PASC mới ghi phương án (b271)

Trước b271, bấm "Lưu & duyệt" luôn gửi `dg_save` khi có dòng đổi giá, kể cả khi đang duyệt tờ trình "kèm bồi thường, bảo lãnh" hay khi mình chỉ là Phối hợp/kiểm tra,
nên TPAX ghi "Cán bộ cập nhật phương án tại màn hình phê duyệt" sai người. Từ b271 app chỉ gửi `dg_save` khi đủ cả ba (`TascoTpaxDg.writeMode`):

| Điều kiện | Nguồn |
|---|---|
| Tờ trình là duyệt phương án thuần (`hanh_dong` = `PHUONG_AN`); thiếu thì dòng "Trình phê duyệt giá khắc phục tổn thất" mới nhất | `dg:` `hanh_dong` (extension đọc thẳng từ TPAX), `detail.qua_trinh_xu_ly` |
| Hồ sơ ở 06 Chờ duyệt PASC (đọc lại ngay trước khi gửi lệnh) | `tpax_claims.data.ma_trang_thai` |
| Vai trò của mình trên tờ trình là "Duyệt chính" | `dg:` `tinh_toan.ls_duyet.phe_duyet` |

- Tờ trình `PHUONG_AN_BOI_THUONG(_BAO_LANH)`, `PHUONG_AN_BAO_LANH`, `BOI_THUONG(_BAO_LANH)`, vai trò Phối hợp/kiểm tra, hoặc không ở 06: chỉ duyệt. Tab khóa sửa giá, số vụ, Reset giá; nút dưới đáy là "Duyệt hồ sơ"; màn Hoàn tất ghi "Không ghi phương án lên TPAX", tổng tiền và số đối chiếu gửi `dg_approve` lấy đúng giá TPAX đang lưu.
- Khi chỉ duyệt, tab bỏ bản nháp sửa giá trên app và hiện đúng giá TPAX đang lưu.
- Chưa đủ dữ liệu để kết luận: vẫn cho sửa giá, nhưng màn Hoàn tất có công tắc "Ghi giá đã sửa lên TPAX", mặc định tắt.
- `dg_save` gửi kèm `guard: {hanh_dong:'PHUONG_AN', vai_tro:'Duyệt chính', ma_trang_thai:'TPAX/TTHS/06', chac}`.

**Đề xuất cho extension (chưa sửa máy trung gian):** trong `dg_save`, trước khi gọi `LuuChiTietTinhToan`, đọc lại `Liet_ke_trang` / `LayChiTietTinhToan`
và dừng (`error`) nếu `hanh_dong` của tờ trình không bắt đầu bằng `PHUONG_AN` (b273), `ls_duyet.phe_duyet` khác "Duyệt chính", hoặc hồ sơ không ở `TPAX/TTHS/06`. Như vậy bản app cũ còn trong bộ nhớ đệm cũng không ghi sai được.

## Giá nhảy về 0 sau khi sửa rồi bấm Duyệt (b271)

Màn hạng mục chỉ ghi số đã gõ khi trình duyệt bắn sự kiện `change`. Ô tiền tự định dạng lại bằng mã trong lúc gõ; Safari trên iPhone có lúc không bắn `change`
(dễ gặp sau nút xóa ×, nút này đã ghi 0 vào dòng), nên bấm Duyệt khóa dòng với số cũ là 0. Từ b271: ô số đánh dấu "đã gõ" ở sự kiện `input`, và mọi thao tác (Duyệt, Tiếp theo, Mở khoá, Đóng, vuốt đóng, mở ảnh) ghi số đang gõ vào dòng trước; rời ô (`focusout`) cũng ghi.

### b273: tờ trình phương án kèm bồi thường / bảo lãnh vẫn ghi PASC

Người dùng xác nhận: với tờ trình "Trình phê duyệt giá khắc phục tổn thất kèm bồi thường, bảo lãnh" (hồ sơ vẫn ở 06 Chờ duyệt PASC) người duyệt chính vẫn điều chỉnh PASC.
`writeMode` coi mọi tờ trình có phương án (`PHUONG_AN`, `PHUONG_AN_BOI_THUONG`, `PHUONG_AN_BAO_LANH`, `PHUONG_AN_BOI_THUONG_BAO_LANH`) như nhau: ghi khi hồ sơ 06 và mình là Duyệt chính.
Chỉ tờ trình `BOI_THUONG`, `BOI_THUONG_BAO_LANH` (và các bước bồi thường, bảo lãnh 08/10) mới chỉ duyệt. `dg_save.guard` gửi `hanh_dong` thật và `loai_trinh`; đề xuất cho extension sửa theo: dừng khi `hanh_dong` không bắt đầu bằng `PHUONG_AN`.

## Trạng thái hồ sơ đổi ngay sau khi duyệt (b275)

Sau khi `dg_approve` báo thành công (cả Duyệt lại, duyệt hồ sơ bồi thường) và sau khi `dg_return` xong, app gọi `dgStatusAfter`: nhãn trạng thái ở thẻ đầu hiện "Đang cập nhật trạng thái…",
máy trung gian đồng bộ đúng hồ sơ này từ TPAX (cùng lệnh nút Đồng bộ ngay, không che màn hình), rồi app đọc lại danh sách và chi tiết: thẻ đầu, danh sách, thanh Xử lý % đổi theo trạng thái thật.
Đồng bộ lỗi thì hỏi lại `tpax_claims` 10 giây một lần, tối đa 2 phút; vẫn chưa đổi thì giữ trạng thái cũ và báo bấm Đồng bộ ngay. App không tự đoán trạng thái mới.
Tờ trình đã duyệt: tab bỏ bản nháp sửa giá, hiện giá TPAX, không còn hỏi "Lấy giá mới / Giữ giá của tôi"; nút Duyệt giá ở thanh chọn ghi "Đã duyệt".

## b279: Tài liệu bồi thường sau khi duyệt

Hồ sơ đã duyệt có khối **Tài liệu bồi thường** ở đầu tab Duyệt giá: 6 PDF như tab cùng tên trên TPAX (GCN, 01.07, 01.08, 01.13, 01.14, 01.10),
xem trong app, chia sẻ hoặc tải về, tự lấy sau khi duyệt và có nút Lấy lại. Chi tiết và đặc tả lệnh extension `btdocs`: docs/tpax-tai-lieu-boi-thuong.md.

## b286: cấp LV2 được sửa giá

Người dùng xác nhận cấp LV2 (`ls_duyet.stt = 2`) được sửa giá trên tờ trình phương án, kể cả khi `phe_duyet` là "Phối hợp/kiểm tra". Quy tắc này thay cho điều kiện chỉ "Duyệt chính". Extension không được chặn theo `phe_duyet` khi `stt = 2`.

## b396: chờ cấp duyệt khác thì chỉ xem

TPAX duyệt nhiều cấp. `tpax_claims.duyet` (máy trung gian đọc luồng duyệt) có `cap: [{c, ai, ok, luc}]` và `cho` = cấp đang chờ.
Cấp của mình lấy từ tờ trình (`ls_duyet.stt`, thường là 2), thiếu thì so tên người duyệt (`ls_duyet.nsd_duyet_ten`).
Khi `cho` khác cấp của mình (đã duyệt LV2 nay chờ LV4, hoặc chưa tới lượt): tab Duyệt giá và màn Duyệt hồ sơ bồi thường chỉ xem, thẻ khóa ghi
"Bạn đã duyệt LV2 lúc …, đang chờ LV4 duyệt" kèm từng cấp ai duyệt lúc nào. `dgGuard` đọc lại `duyet` trước mọi lệnh dg_save / dg_approve / dg_return và không gửi nếu không đúng lượt.
Nguyên nhân lỗi cũ: chỉ xét tờ trình trên app (`ls_duyet.ngay_duyet`), mà bản lưu ở app có thể cũ (64H00907 lưu lúc 25/12, chưa ghi ngày duyệt) dù TPAX đã ghi LV2 duyệt 28/12.
Không biết cấp của mình thì không khóa (giữ như trước).
