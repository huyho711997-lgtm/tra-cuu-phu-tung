-- b459: nấc 2, tự trả lời gara hỏi trạng thái hồ sơ. Công tắc MỚI tu_tra_loi mặc định TẮT
-- (không dùng ev_tien_do cũ, vốn chưa có tác dụng, để lên bản không tự bật gửi).
alter table public.tpax_zalo_cfg
  add column if not exists tu_tra_loi boolean not null default false,
  add column if not exists tu_chac int not null default 90 check (tu_chac between 50 and 100),
  add column if not exists tu_kem_tep boolean not null default true,
  add column if not exists tu_nghi_phut int not null default 30 check (tu_nghi_phut between 0 and 240),
  add column if not exists tu_bat_luc timestamptz not null default now();
-- Máy trung gian hẹn giờ tự gửi (tu_gui_luc); người duyệt bấm huỷ trên app (tu_huy)
alter table public.tpax_zalo_hoi
  add column if not exists tu_gui_luc timestamptz,
  add column if not exists tu_huy boolean not null default false;
