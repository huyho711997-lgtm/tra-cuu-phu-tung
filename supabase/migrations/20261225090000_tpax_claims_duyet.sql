-- b235: cấp duyệt (level) của hồ sơ đang chờ duyệt, máy trung gian ghi (extension 1.35.126, cap-duyet.js). null = không chờ duyệt / chưa đọc
alter table public.tpax_claims add column if not exists duyet jsonb;
comment on column public.tpax_claims.duyet is 'Cấp duyệt TPAX của tờ trình đang chờ: {v,loai,trinh,cho,cap:[{c,ok,ai,luc,cuoi,n}]}';
