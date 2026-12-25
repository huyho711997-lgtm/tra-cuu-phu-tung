# Làm PASC — tách khỏi Duyệt giá
## Nguồn đã khảo sát
Extension 1.35.108, file `bao-gia-ocr.js`: modal #CarCompensationQuotation, gara được chọn tại #garaBaoGia tr.selected, có data-ma-gara, data-bt-gara, data-so-id-doi-tuong. Các dòng tại #tableDsHMTTBaoGia tbody tr.gara_bg_ctiet. Ba nhóm tiền gara: tien_vtu, tien_nhan_cong, tien_khac; đề xuất trước giảm: các trường *_dx; tỷ lệ riêng tl_giam_gia_*.
Extension ghép OCR theo hạng mục, giữ số lượng, gộp các dòng cùng loại tiền, dùng giá gara làm trọng số tỷ lệ giảm, chuyển vật tư sang nhân công nếu ô vật tư bị khóa tại hạng mục sửa (có cảnh báo). Điền bốn bước và kiểm tra lại ô. Không tự bấm lưu máy chủ.
Ở trạng thái 05 thấy bảng báo giá và hai nút riêng btnLuuBaoGiaGara, btnKetThucBaoGia. Trạng thái 04 chưa kết thúc giám định không nhận PASC. Chưa xác minh endpoint lưu chính thức; không sử dụng API Manager/Approved (price_get/price_save/claim_approve).
## Phiên bản bản nháp
App đọc ảnh, giữ dòng OCR, ghép hạng mục có tìm kiếm; sửa số lượng/giá/% riêng, lưu nháp price:<so_hs> như trước, xem trước tổng theo hạng mục (không ghi TPAX). Giá bắt buộc là số nguyên không âm, đề xuất không vượt giá gara; dòng phụ/không duy nhất được báo để người dùng xác nhận. Bản nháp cũ giữ số liệu và khấu hao cũ nhưng không áp khấu hao vào bản xem trước PASC. Giá sau giảm là tạm tính, chưa phải tiền bồi thường. Ghi TPAX: xem mục b201.
## Bước tích hợp chính thức cần xác minh
1. Máy trung gian đọc thật đúng số hồ sơ và đối tượng, trạng thái 05, đúng gara được chọn từ data-ma-gara/data-bt-gara/data-so-id-doi-tuong. Snapshot các khóa dòng và giá hiện tại, phiên đăng nhập còn hợp lệ, không đoán gara từ tên.
2. App hiển thị bảng giá snapshot, từng thay đổi có nguồn; tách riêng giá gara, đề xuất và tỷ lệ. Dòng khóa vật tư đối chiếu ô khóa thực tế. Không gộp mơ hồ hoặc ghi đè dòng không xuất hiện trong bản nháp. Người dùng xác nhận.
3. Ngay trước ghi, so sánh lại hồ sơ/gara/đối tượng/trạng thái và snapshot; bất kỳ khác biệt nào dừng, cho xem chênh lệch. Chỉ điền các trường được chọn theo đúng logic extension và đọc lại DOM.
4. Xác minh và sử dụng đúng handler nút Lưu báo giá gara, đọc lại từ máy chủ và so sánh từng trường/số lượng/tổng. Timeout: chỉ đọc lại để xác định kết quả trước khi cho ghi lại. Không tự bấm Kết thúc báo giá, Trình PASC hay Duyệt hồ sơ.
## Giao diện (b184)
- Thẻ đầu tab: Gara báo / Đề xuất / Sau giảm; khi còn dòng chưa hợp lệ ghi "Chưa tính" thay cho dấu gạch, kèm thẻ trạng thái (số dòng, số dòng cần ghép, đã lưu nháp).
- Thông báo và các điểm cần kiểm tra gom vào một khối, cùng kiểu khối thông báo của Duyệt giá.
- Danh sách dòng báo giá dùng thẻ như Duyệt giá: số thứ tự, tên gara báo, loại tiền (Phụ tùng / Nhân công / Sơn), hạng mục TPAX đang ghép hoặc "Chưa ghép hạng mục", giá kho; bên phải tiền đề xuất, giá gara gạch ngang, % giảm. Dòng cần xử lý viền cam. Bấm cả thẻ để sửa.
- Bỏ ô nhập nhỏ trong danh sách (iPhone tự phóng to khi chữ dưới 16px). Sửa Đề xuất / Giảm % / dùng giá kho trong bảng sửa dòng, ô nhập 16px, nút Xong cố định dưới bảng.
- Chưa có dòng: màn trống với nút Đọc báo giá bằng AI, Ảnh từ máy, Nhập tay.
## Hạng mục phụ (b185)
- Bảng sửa dòng có lựa chọn "Ghép vào hạng mục này là: Hạng mục chính / Hạng mục phụ" ngay dưới ô Hạng mục TPAX. Chọn hạng mục khác không xoá lựa chọn phụ.
- Dòng phụ (ốp, pát, ke… của hạng mục) được cộng vào hạng mục đã chọn theo loại tiền, như extension gộp các dòng cùng hạng mục; mức độ "Chưa xác định".
- Dòng phụ không còn bị chặn như lỗi: chỉ hiện trong "điểm cần xác nhận" để đối chiếu khi xem trước. Trên danh sách, dòng phụ có thẻ "Phụ · của <hạng mục>".
- Nguyên nhân lỗi: bản nháp #127 bỏ ô "Ghép theo hạng mục phụ" khỏi bảng sửa dòng, khi chọn hạng mục luôn đặt phụ = không, và tính phương án coi mọi dòng phụ là lỗi.

## Form dòng báo giá (b186)
- Thứ tự hạng mục / ghép chính-phụ → giá gara → đề xuất và giảm giá. Tổng sau giảm cố định trên chân form.
- Tiền gara = số lượng × đơn giá (làm tròn VND); trường hợp OCR ghi khác phải bấm Tính lại rõ ràng. Khi chưa sửa đề xuất, đề xuất tự theo giá gara; nếu đã sửa thì giữ nguyên và cảnh báo nếu vượt giá gara.
- Số lượng, phần trăm nhận dấu phẩy thập phân; tiền định dạng hàng nghìn khi nhập, nút xóa bên phải; không vẽ lại toàn form khi nhập.
- Các lựa chọn chính/phụ và mức độ được giữ khi đổi hạng mục; không thay đổi luồng ghi TPAX (chỉ lưu nháp).
## Chọn hạng mục phụ ngay trong danh sách (b187)
- Bảng "Chỉnh dòng báo giá" (b186) chỉ hiện lựa chọn chính / phụ sau khi dòng đã ghép, nên dòng chưa ghép không thấy chỗ chọn phụ.
- Nay lựa chọn "Ghép vào hạng mục TPAX là: Hạng mục chính / Hạng mục phụ" luôn hiện, kèm gợi ý. Mỗi mục trong danh sách chọn hạng mục có nút "Ghép làm phụ": bấm tên để ghép làm chính, bấm nút để ghép làm phụ (mức độ Chưa xác định).
- Ô tìm lọc theo từng mục (cả hai nút ẩn/hiện cùng nhau).
## Bảng Hạng mục phụ (b188)
- Trên TPAX, "hạng mục phụ" là mục loại `PHU` trong danh mục (`hang_muc_phu`, 223 mục ô tô: Công thay thế phụ tùng, Công tháo lắp phục vụ sửa chữa, Keo kính, Keo chạy chỉ…). Mỗi mục có mã riêng (TPAX/HMTT/XCG/…), mức độ "Chưa xác định" (TPAX/MĐTT/16), gắn với đối tượng bảo hiểm, không gắn hạng mục chính. Trong tổn thất (`ton_that`) và tờ trình, mục này có `loai`/`loai_hang_muc` = `PHU`.
- Tab Làm PASC tách hai bảng: Hạng mục chính và Hạng mục phụ. Bảng phụ gồm dòng báo giá ghép vào mục PHU, cộng các mục PHU đã có trên TPAX mà chưa có dòng giá (bấm "Thêm giá").
- "+ Thêm hạng mục phụ" mở bảng chọn: mục phụ trên hồ sơ trước, rồi danh mục TPAX (đọc `tpax_catalog` k=`hang_muc_ton_that`, lọc `loai=PHU`, bỏ xe máy). Bảng sửa dòng cũng có "Hạng mục phụ trong danh mục TPAX…" cuối danh sách chọn.
- Mục chọn từ danh mục chưa có trong tổn thất: gắn đối tượng chính (VCX), cờ `hmp`, vẫn lập phương án và báo "cần thêm khi ghi" (điểm cần xác nhận).
- Lựa chọn b185/b187 đổi tên thành "Cách ghép: Dòng chính / Gộp vào hạng mục" (chi tiết ốp, pát, ke… gộp tiền vào hạng mục chính) để không nhầm với hạng mục phụ của TPAX; ẩn khi đã chọn mục phụ.
## Một danh sách, giảm giá theo loại, bảng sửa gọn (b189)
- Bỏ tách hai bảng: mọi dòng báo giá nằm chung một danh sách theo thứ tự báo giá; dòng ghép mục PHU có thẻ nhỏ "Hạng mục phụ"; mục PHU có trên TPAX mà chưa có giá nằm cuối danh sách ("Thêm giá"). Một nút "+ Thêm dòng báo giá"; chọn mục phụ trong danh mục ở cuối danh sách chọn hạng mục của bảng sửa dòng.
- Giảm giá: ô Chung (`gg`) và ô theo loại Phụ tùng / Nhân công / Sơn (`ggBy.PT/NC/SON`, để trống = theo chung). Thứ tự ưu tiên: % riêng của dòng > % theo loại > % chung. Cập nhật thẻ đầu tab, danh sách và tổng ngay khi gõ (trước đây chỉ khi rời ô, nên vẫn hiện số cũ).
- Bảng "Chỉnh dòng báo giá": bỏ ba khối đánh số 01/02/03, còn hai khối (hạng mục; tiền). "Cách ghép" thành công tắc "Gộp vào hạng mục". Số lượng / Đơn giá / Gara báo một hàng, Đề xuất / Giảm % một hàng, giảm nhanh một hàng. Sau giảm và tiền đã giảm ở thanh đáy; hai nút Xóa dòng và Lưu dòng bằng nhau.
## Khối Giảm giá mới, bỏ "Gộp vào hạng mục" (b190)
- Khối Giảm giá: hàng đầu có tổng tiền giảm và ô Chung nổi bật; dưới là ba hàng Phụ tùng / Nhân công / Sơn, mỗi hàng ghi "Theo chung x%" hoặc "Mức riêng y%", số dòng, tiền giảm của loại đó và ô % riêng (để trống = theo chung, không còn số mờ dễ tưởng đã nhập). Tiền giảm và tổng cập nhật ngay khi gõ, không mất ô đang nhập.
- Bỏ hẳn "Gộp vào hạng mục" (công tắc, nút "Gộp vào" trong danh sách chọn, phần tính gộp) vì TPAX không có chức năng này. Dòng AI chỉ khớp một phần tên (cờ `phu`) giờ là điểm cần sửa: thẻ "Kiểm tra hạng mục · gần giống X", chọn lại hạng mục là hết cảnh báo; không cộng vào hạng mục chính.


## b191: giảm giá chung/loại áp thật vào từng dòng

- Nguyên nhân: bảng sửa dòng cũ hiện ô Giảm % bằng mức đang áp (lúc đó 0) và ghi lại số đó vào dòng, nên mỗi dòng có "0% riêng" và che mất mức Chung/loại nhập sau.
- Ô Giảm % của dòng để trống nghĩa là theo loại rồi theo chung. Gợi ý mờ hiện mức đang áp, có nút "Theo chung x%" (hoặc "Theo sơn x%") để bỏ % riêng.
- Chỉ số người dùng tự gõ hoặc bấm nhanh (0/5/10/15/20) mới thành % riêng (cờ `rateOwn`).
- Bản nháp cũ: dòng có `rate:0` mà không có `rateOwn` được hiểu là theo chung khi mở lại. % riêng lớn hơn 0 giữ nguyên.
- Thẻ dòng ghi "giảm x% riêng" khi dòng có % riêng; khối Giảm giá đếm số dòng có % riêng theo từng loại.

## b192: Giảm giá nằm trong thẻ tổng

- Khối Giảm giá (Chung, Phụ tùng, Nhân công, Sơn) chuyển từ khối Báo giá gara xuống thẻ tổng cuối danh sách, theo thứ tự: Tổng gara báo, Tổng đề xuất, Giảm giá, Sau giảm. Bỏ dòng "Giảm giá theo hạng mục" vì khối Giảm giá đã ghi tổng tiền giảm.
- Khi gõ %, chỉ thay danh sách dòng và hai bảng tổng, ô đang gõ giữ nguyên nên không mất bàn phím.

## Tổng bản nháp và xem trước TPAX (b193)
- Tổng đề xuất, giảm giá theo loại và sau giảm của thẻ tổng tính trên cùng các dòng giá, làm tròn từng dòng theo % hiệu lực (riêng dòng, riêng loại, chung). Dữ liệu tiền thiếu/sai không hiện tổng giảm chắc chắn.
- Ví dụ cùng hạng mục: đề xuất 500.000 ở 20% và 1.000.000 ở 0% riêng => tổng đề xuất 1.500.000, giảm 100.000, sau giảm 1.400.000. Mức giảm riêng 0% khác với bỏ trống.
- Màn xem trước giữ cách gộp có trọng số giá gara của extension: cùng ví dụ trên có số tạm tính 1.350.000. Hiển thị hai giá trị có nhãn khác nhau; chưa xác minh cách TPAX lưu và tính lại, không bật ghi TPAX.

## b195: ô số căn giữa trong bảng sửa dòng

- Số lượng, Đơn giá, Đề xuất, Giảm (%) căn giữa, lề trong hai bên 30px; nút xóa nằm đè bên phải nên số không bị đẩy sát mép khi nút hiện/ẩn. Bỏ chữ % trong ô Giảm vì nhãn đã ghi "Giảm (%)". Gara báo cũng căn giữa.

## b196: thanh nút đáy Làm PASC

- Lưu nháp / Xem trước TPAX chuyển vào thanh đáy cố định (`footer[data-rv-dock]`, cùng kiểu `tp-dg-dock-slot` với tab Duyệt giá): nền trắng liền, viền trên, không còn nổi đè và lộ dòng báo giá bên dưới. Thanh chỉ hiện ở tab Làm PASC khi đã có dòng.

## b197: danh sách chọn Hạng mục TPAX

- Mở "Hạng mục TPAX" trong bảng sửa dòng: thẻ có ô tìm (kính lúp, 16px), dòng đếm "n hạng mục trong tổn thất" / "n kết quả", mỗi hạng mục một thẻ bo tròn với nhãn mức độ (cam) hoặc "Chưa xác định" (xám), "Hạng mục phụ" (xanh), vòng tích bên phải; hạng mục đang ghép có viền xanh và dấu tích. Không khớp thì hiện lời nhắc. Nút "+ Hạng mục phụ trong danh mục TPAX…" ở cuối. Thanh cuộn mảnh, danh sách cao tối đa 300px.

## b200: màn Xem trước phương án, và vì sao chưa ghi được lên TPAX

- Giao diện: thẻ đầu nền xanh đậm (biển số, số hồ sơ, gara, Gara báo / Đề xuất / Sau giảm, hai cách tính và nhãn khớp/lệch), khối "Chưa ghi lên TPAX", khối điểm cần sửa/xác nhận như tab, mỗi hạng mục một thẻ: từng loại tiền ghi giá gara (gạch nếu khác), đề xuất, % giảm và **số sau giảm** bên phải. Trước đây bên phải là đề xuất (chưa trừ %), nên trông như chưa giảm. Bỏ dấu "·" thừa khi hồ sơ thiếu biển số.
- Thẻ Báo giá gara: hai nút Đọc lại / Ảnh từ máy canh phải.
- Ghi lên TPAX: app chưa gửi lệnh nào. Bảng `tpax_jobs` 30 ngày qua không có lệnh lưu báo giá gara nào (chỉ có `dg_save`, `dg_approve` của Duyệt giá, `tt_edit`, ảnh, giấy tờ…), và extension chưa có bộ nhận cho việc này. Muốn ghi được cần:
  1. Extension (máy trung gian) nhận lệnh mới, đề xuất tên `pasc_save`, chỉ máy đã chọn trong `tpax_relay` nhận, như `tt_edit`.
  2. Lệnh chạy đúng các bước ở mục "Bước tích hợp chính thức cần xác minh" phía trên: mở #CarCompensationQuotation đúng hồ sơ, đúng gara (data-ma-gara/data-bt-gara/data-so-id-doi-tuong), trạng thái 05; điền bằng hàm điền của `bao-gia-ocr.js`; bấm đúng nút Lưu báo giá gara (btnLuuBaoGiaGara); đọc lại từ máy chủ và so từng trường. Không bấm Kết thúc báo giá / Trình PASC / Duyệt.
  3. Hạng mục phụ chưa có trong tổn thất (vd "Công thay thế phụ tùng") phải thêm vào tổn thất trước (như `tt_edit`).
  4. Payload đề xuất: `{gara:{ma,bt,so_id_doi_tuong}, rows:[{hang_muc,so_id_doi_tuong,lh_nv,PT|NC|SON:{gara,proposal,rate}}], lines:[…bản nháp…], total:{gara,proposal,discount,net}, stamp}`; app chỉ gửi sau khi người dùng xác nhận trên màn xem trước, rồi theo dõi `status` như các lệnh khác.

## b201: đẩy phương án lên TPAX
Đã đọc mã nguồn trang `/CarClaim/CarCompensation` ngày 24/12/2026 (`ModalLapBaoGiaGaraService.js`, `ModalTrinhDuyetService.js`, `ModalLapPhuongAnService.js`). Mục "Bước tích hợp chính thức cần xác minh" ở trên được thay bằng phần này.

### API TPAX (POST qua `new Service(false).postData`, tiền tố `/CarClaim/CarCompensation/`)
| Việc | Lệnh | Tham số |
|---|---|---|
| Danh sách gara báo giá | `layGaraBaoGia` | `ma_doi_tac, so_id` |
| Bảng báo giá một gara | `layGaraBaoGiaCT` | thêm `bt_gara, gara, so_id_doi_tuong` |
| Lưu báo giá (nút Lưu) | `suaGaraBaoGiaCT` | như trên + `arr` = **toàn bộ** các dòng, mọi giá trị là chuỗi (như `html2json()`) |
| Kết thúc báo giá, TPAX tạo phương án | `ketThucBaoGia` | như `layGaraBaoGiaCT` |
| Danh sách phương án | `layDSPhuongAn` | `ma_doi_tac, so_id` |
| Trình duyệt (**chưa làm**) | `/CarClaim/CarClaimCommon/trinhDuyet` | `loai: XE_TRINH_DUYET_DUYET_GIA`, `hanh_dong: PHUONG_AN / PHUONG_AN_BOI_THUONG / PHUONG_AN_BOI_THUONG_BAO_LANH`, `ds_so_id_pa`, `arr` người duyệt lấy từ `laythongtinduyethoso` |

- % giảm là **số nguyên**, trừ trên tiền đề xuất của cả hạng mục theo từng cột. App gộp % theo tiền đề xuất; ra số lẻ thì chặn, yêu cầu đặt cùng mức.
- Vật tư nhập được với cả hạng mục Sửa chữa (`BG_VTU_MOI_LOAI_XL`), nên app không chuyển sang nhân công nữa.
- `ngay_dong_bg` = 30000101 là chưa kết thúc.
- Hạng mục phụ mới: `loai_hang_muc 'B'`, `bt 0`, mức độ TPAX/MĐTT/16, có vật tư thì Thay thế, không thì Sửa chữa.

### Lệnh app → extension (`pasc-jobs.js`, từ bản 1.35.113)
- `pasc_load`: ghi `tpax_catalog` k=`pasc:<so_hs>` `{at, so_id, ma_trang_thai, trang_thai, garas:[{gara, bt_gara, so_id_doi_tuong, ten, closed, pasc, sig, rows}], so_pasc}`.
- `pasc_save`: `{gara:{gara,bt_gara,so_id_doi_tuong}, sig, rows:[{hang_muc,ten,phu,so_luong,PT|NC|SON:{gara,dx,rate}}], proposal, finish}`.
- Dừng, không ghi khi: hồ sơ không ở TTHS/05, báo giá đã kết thúc, `sig` khác (có người vừa sửa), TPAX có giá cho hạng mục ngoài bản nháp, tổng đề xuất lệch, lệnh chờ quá 15 phút. Ghi xong đọc lại so từng ô; chưa khớp thì không kết thúc báo giá.
- Không trình duyệt, không duyệt.

## b202: ảnh giám định trong bảng sửa dòng
- Dải ảnh tổn thất (`ph.list`, `loai='TT'`, `ma_file` = mã hạng mục đang ghép) nằm ngay trên phần nhập giá; đổi hạng mục thì đổi ảnh. Có nút "Hạng mục này / Tất cả"; hạng mục không có ảnh riêng thì hiện toàn bộ ảnh tổn thất.
- Chạm ảnh mở trình xem chung của app, kèm Gara báo / Đề xuất / Sau giảm của dòng đang sửa. Số đang nhập dở vẫn giữ.

## b203: bổ sung ảnh cho từng hạng mục (tab Tổn thất)
- Nút máy ảnh ở mỗi hạng mục: chọn tối đa 24 ảnh, xem lại rồi bấm đẩy. App gửi từng lô 6 ảnh bằng lệnh `tt_photo` với `create:false, append:true`; lô đã xác nhận không gửi lại khi thử lại.
- `append` cần extension 1.35.114: đếm số ảnh mới (không tính ảnh cũ) hoặc theo tên tệp vừa gửi. Không có `append` thì hạng mục đã có ảnh vẫn bị từ chối như cũ (luồng giám định từ xa).
- TPAX trả `thay_the_sc_ten`, `chinh_hang_ten`, `thu_hoi_ten` dạng biểu tượng HTML, nên nhãn và ô đếm đọc theo mã `T/S`, `C/K` khi không có chữ.

## b204: thêm hạng mục bằng tay (tab Tổn thất)

- Nút "Thêm hạng mục" dưới 4 ô thống kê (có cả khi hồ sơ chưa có hạng mục). Điều kiện trạng thái: xem b244 ở cuối tài liệu.
- Bắt buộc: tên theo danh mục TPAX, mức độ, phương án, ít nhất 1 ảnh (TPAX tạo hạng mục bằng cách phân loại ảnh). Hạng mục đã có trên cùng đối tượng bị khóa trong danh sách chọn.
- Gửi lệnh `tt_photo`: lô đầu tối đa 6 ảnh với `create:true`; các lô sau `create:false, append:true` (cần extension 1.35.114). Bấm Thử lại không gửi lại các lô đã xong.
- Extension đọc lại bảng tổn thất ngay sau khi tạo; app tải lại hồ sơ và ảnh khi xong, kể cả khi đóng hộp giữa chừng sau lô đầu.
- Chưa thử ghi thật lên TPAX từ màn này; đường tạo của extension đã chạy thật qua "Đẩy hồ sơ từ xa".

## Extension 1.35.115: đóng tab tự mở sau khi tải ảnh / thêm hạng mục

- Tab "Hồ sơ giám định" do extension mở được đánh dấu bằng `sessionStorage.kgcTtTab` = số hồ sơ. Hết lệnh `tt_photo` của hồ sơ (xong hoặc lỗi) thì đóng, kể cả khi tab đang hiện trước mặt.
- Extension khởi động lại thì dọn các tab còn dấu, trừ tab đang xem.
- Không đóng: tab người dùng tự mở, và tab tự mở mà người dùng đã chuyển sang hồ sơ khác.

## b205: phương án & trình duyệt (extension 1.35.116)

Mở bằng nút "Phương án & trình duyệt" ở tab Làm PASC hoặc sau khi đẩy báo giá xong. Mã: `tasco-tpax-plan.js` (app), `pasc-plan-jobs.js` (extension).

| Bước | Lệnh app | Lệnh TPAX |
|---|---|---|
| Đọc | `pasc_plan_load` → `tpax_catalog` k=`pasc2:<so_hs>` | `layThongTinChiTietHoSo`, `layDSPhuongAn`, `xemChiTietPhuongAn`, `LayChiTietPAGiamTruTheoQTBH`, `xemthongTinChiTietBTVDanhGiaTemp`, `laythongtinduyethoso` |
| Phương án | `pasc_plan_save` `{plan}` | `LuuChiTietPAGiamTruTheoQTBH` (chỉ khi đổi giảm trừ) rồi `luuPhuongAnVCX` |
| Đánh giá | `pasc_plan_save` `{btv}` | `luuThongTinDanhGiaBTVTemp`, 7 tiêu chí bắt buộc + nhận xét |
| Trình | `pasc_submit` `{hanh_dong, nd, expect}` | `/CarClaim/CarClaimCommon/trinhDuyet` |
| Tờ trình PDF | `contract_pdf` loại `pasc` / `pascbt` | `/common/printpdf`, in ngay trong tab đang mở |

- Công thức (đối chiếu `tinhPABoiThuongPA`, 24/12/2026), làm tròn từng hạng mục: khấu hao = (vật tư − giảm giá vật tư) × %; giảm trừ = (đề xuất − khấu hao − giảm giá) × %; bồi thường = đề xuất − giảm giá − khấu hao − giảm trừ − miễn thường/vụ × số vụ, không âm. `khau_tru` C/K không làm đổi kết quả.
- Loại trình mặc định: bồi thường dưới 10 triệu → kèm bồi thường, từ 10 triệu → chỉ phương án (TPAX chặn kèm bồi thường từ 10 triệu).
- Không ghi khi: phương án đổi sau lúc đọc (`sig`), đã trình, không ở TTHS/05, đã duyệt, nhiều nghiệp vụ, có số tiền giảm trừ nhập tay. Khoản khấu trừ / đối trừ / % trách nhiệm nhập trên TPAX thì app không cho sửa số.
- Trình: tiền phải đúng số người dùng xác nhận, đủ đánh giá, đúng một phương án chờ trình; chỉ gửi một lần, mất phản hồi thì đọc lại lịch sử trình.
- Người trình là tài khoản đang đăng nhập TPAX ở máy trung gian. Chưa làm: hủy trình, thuế VAT, chi phí khác, trình riêng từng phương án khi có nhiều xe.
- Phần ghi và trình chưa chạy thật lần nào tính đến lúc viết.

## b212: lùi trạng thái (extension 1.35.120, `case-back-jobs.js`)

Lệnh `case_back`, `changes={step,from}`, mỗi lệnh lùi đúng một bước, nút nằm đầu phần Thông tin tai nạn:

| step | Từ | API TPAX | Điều kiện |
| --- | --- | --- | --- |
| `trinh` | 06 Chờ duyệt PASC | `CarClaimCommon/huyTrinhDuyet` | tài khoản máy trung gian là người trình, chưa ai duyệt, đúng 1 phương án chưa duyệt |
| `gd` | 05 Đã giám định chi tiết | `CarInvestigation/undoendinspection` | `ngay_ket_thuc_gd` đã có |

Đọc TPAX trước và sau khi đổi; mất mạng thì đọc lại, không gửi lần hai. Kết thúc giám định lại vẫn làm trên TPAX.

## Gửi giá sơ bộ cho gara (b242)

- Nút **Gửi gara** ở thanh đáy tab Làm PASC (`gsOpen`), dùng được cả khi hồ sơ mới lập nháp. Nội dung dựng từ bản nháp đang mở bằng `tasco-tpax-gara.js`, tính bằng `pascDraftTotals` / `pascAfter`.
- Hai dạng: ảnh bảng giá (canvas) và tin nhắn sửa được. App mở bảng chia sẻ để người dùng chọn Zalo và người nhận; không tự gửi, không ghi TPAX.
- Không đưa ra ngoài: kho giá, hạng mục TPAX đang ghép, mức độ tổn thất. Ghi chú dòng mặc định tắt. Dòng chưa có giá hợp lệ ghi "Đang xem xét", không cộng tổng.
- Nút Zalo theo số điện thoại chỉ hiện khi tên gara trùng hẳn và duy nhất trong danh bạ gara.

Test: `tests/tpax-gia-gara.test.cjs`.

## b243: thanh nút Làm PASC

- Dùng chung thành phần `.tp-dg-dock` với tab Duyệt giá: ba nút công cụ đều nhau (Lưu nháp, Gửi gara, Trình duyệt), nút chính "Xem trước TPAX" trải hết chiều ngang.

## b244 / extension 1.35.127: thêm hạng mục theo trạng thái

| Trạng thái | Nút "Thêm hạng mục" |
|---|---|
| 02, 03 | Khóa, chờ sang bước giám định chi tiết |
| 04 Chờ giám định chi tiết | Thêm được |
| 05 Đã giám định chi tiết | Hỏi "Mở lại giám định" (`case_back` step `gd`), xong tự mở bảng thêm |
| 06 Chờ duyệt PASC | Mở bảng trạng thái để hủy trình trước |
| 07 trở đi, hồ sơ hủy | Ẩn |

- Căn cứ: đối chiếu `tpax_jobs` với `qua_trinh_xu_ly`, cả 18 lệnh tạo thành công (21-25/12/2026) đều chạy khi hồ sơ ở 04. Chưa có lần nào tạo ở 05 nên chưa biết TPAX có từ chối hay không; app chọn cách an toàn.
- Thêm ảnh vào hạng mục đã có (`append`) và sửa mức độ / phương án đã chạy thật ở 05 nên giữ nguyên.
- Mở lại giám định thì TPAX tự hủy kết thúc báo giá gara (nhật ký hồ sơ 0008687, 24/12/2026).
- Extension kiểm tra trạng thái thật trên TPAX trước khi tải ảnh; khác 04 thì dừng, không để lại ảnh ở mục chưa phân loại.
