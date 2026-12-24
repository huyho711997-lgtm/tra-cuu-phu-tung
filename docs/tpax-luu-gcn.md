# Lưu GCN theo hợp đồng vào mục giấy tờ TPAX (b225 / extension 1.35.123)

- App tạo `tpax_jobs` kind `doc_upload`, `changes: {k:'gcn', ma:'TPAX/GTTL/06', src:'contract_gcn'}`. Không gửi tệp; máy trung gian tự lấy PDF.
- Extension (`jobGcnSave`): đọc tệp của mục (đã có `.pdf` thì dừng, không lưu trùng) → `tpaxContractPdf.readGcn` (chỉ đọc, chậm thì thử lại 1 lần) → `/upload/uploadfile` từng PDF → đọc lại danh sách để xác nhận → `syncManualClaim`.
- App coi mục đã có tài liệu khi vừa lưu xong, hoặc `detail.ho_so_giay_to` có `ma_hs = TPAX/GTTL/06` với `trang_thai = D`. Không tự đánh dấu Hợp lệ.
- Xóa tệp đã lưu: làm trên TPAX.
