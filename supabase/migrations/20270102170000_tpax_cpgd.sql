-- b478: Chi phí giám định (phiếu CPGD của TPAX). Máy trung gian đọc từ TPAX rồi ghi vào đây; app chỉ admin đọc.
-- Giữ nguyên mọi kind cũ của tpax_jobs, thêm 3 lệnh: cp_load (đọc), cp_save (lưu phiếu), cp_submit (trình duyệt).
create table if not exists public.tpax_cpgd (
  so_id text primary key,
  ma_doi_tac text not null default 'TASCO',
  so_hs text not null default '',            -- số phiếu, dạng 1/GD/XCG-01/2027/0000179 (trống khi nháp chưa lấy số)
  so_hs_bt text not null default '',         -- số hồ sơ bồi thường gắn với phiếu
  nsd text not null default '',              -- cán bộ xử lý (email TPAX)
  ten_can_bo text not null default '',
  ngay_ht date,
  tien_dx numeric not null default 0,
  tien_duyet numeric not null default 0,
  ma_trang_thai text not null default '',    -- NHAP | DANG_TRINH | DA_DUYET | DA_CHUYEN_TT | DA_HUY
  trang_thai_ten text not null default '',
  ngay_trinh date,
  ngay_duyet date,
  ngay_chuyen_tt date,
  ngay_huy date,
  khoang_cach numeric,
  khung_gio text,
  phuong_tien text,
  dia_hinh text,
  chi_phi jsonb not null default '[]'::jsonb,     -- 5 dòng chi phí
  thu_huong jsonb not null default '[]'::jsonb,   -- người thụ hưởng
  qua_trinh jsonb not null default '[]'::jsonb,   -- quá trình xử lý
  luong_duyet jsonb not null default '{}'::jsonb, -- cấp duyệt, số người duyệt, lần trình
  dntt jsonb not null default '[]'::jsonb,        -- đề nghị thanh toán khớp phiếu (nếu có)
  synced_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tpax_cpgd_ngay_idx on public.tpax_cpgd (ngay_ht desc);
create index if not exists tpax_cpgd_bt_idx on public.tpax_cpgd (so_hs_bt);

alter table public.tpax_cpgd enable row level security;
revoke all on public.tpax_cpgd from anon;
drop policy if exists tpax_cpgd_read on public.tpax_cpgd;
create policy tpax_cpgd_read on public.tpax_cpgd for select to authenticated
  using ((select tasco_dir_private.is_admin()));
drop policy if exists tpax_cpgd_write on public.tpax_cpgd;
create policy tpax_cpgd_write on public.tpax_cpgd for insert to authenticated
  with check ((select tasco_dir_private.is_admin()));
drop policy if exists tpax_cpgd_update on public.tpax_cpgd;
create policy tpax_cpgd_update on public.tpax_cpgd for update to authenticated
  using ((select tasco_dir_private.is_admin())) with check ((select tasco_dir_private.is_admin()));
-- không có policy delete: phiếu chỉ bị đổi trạng thái, không xoá từ app

alter table public.tpax_jobs drop constraint if exists tpax_jobs_kind_check;
alter table public.tpax_jobs add constraint tpax_jobs_kind_check check (kind = any (array['accident_edit','photos_list','photos_full','doc_upload','tt_edit','tt_catalog','tt_photo','photos_cloud','doc_review','claim_approve','price_get','price_save','guarantee_send','dg_load','dg_save','dg_approve','dg_return','contract_pdf','pasc_load','pasc_save','pasc_plan_load','pasc_plan_save','pasc_submit','case_back','claim_log','claim_chat','claim_file','erp_photos','bt_load','bt_save','bt_submit','login_captcha','login_submit','mail_send','dp_load','dp_save','net_speed','mail_inbox','photo_del','soat_lv2','case_cancel','video','cp_load','cp_save','cp_submit']::text[]));
