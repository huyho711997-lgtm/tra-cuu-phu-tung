alter table public.tpax_zalo_hoi
  add column if not exists nguoi text,
  add column if not exists anh text,
  add column if not exists so_hs text,
  add column if not exists ai jsonb,
  add column if not exists tra_loi text;
