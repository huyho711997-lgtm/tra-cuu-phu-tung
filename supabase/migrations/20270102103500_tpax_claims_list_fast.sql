-- b473: danh sách hồ sơ nhanh khi có hàng nghìn hồ sơ.
-- 1) Tách sẵn tên GĐV / hãng xe / hiệu xe khỏi cột detail (nặng ~8 KB/hồ sơ) để app không phải đọc JSON mỗi lần tải danh sách.
alter table public.tpax_claims
  add column if not exists ten_gdv text generated always as (detail->'ho_so'->>'ten_gdv') stored,
  add column if not exists hang_xe text generated always as (detail->'ho_so'->>'hang_xe_ten') stored,
  add column if not exists hieu_xe text generated always as (detail->'ho_so'->>'hieu_xe_ten') stored;

-- 2) Giờ sửa gần nhất của từng dòng, để app chỉ tải những dòng đổi từ lần trước (kể cả dòng vừa ra khỏi Zone).
alter table public.tpax_claims add column if not exists updated_at timestamptz not null default now();
create or replace function public.tpax_claims_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  if new is distinct from old then new.updated_at := now(); end if;
  return new;
end $$;
drop trigger if exists tpax_claims_touch on public.tpax_claims;
create trigger tpax_claims_touch before update on public.tpax_claims for each row execute function public.tpax_claims_touch();

-- 3) Chỉ mục khớp đúng thứ tự danh sách và lần tải tăng dần.
create index if not exists tpax_claims_list_idx on public.tpax_claims (ngay_mo desc, so_hs desc) where in_zone;
create index if not exists tpax_claims_updated_idx on public.tpax_claims (updated_at);
