-- Soạn văn bản theo lệnh (AI): app tạo việc, máy trung gian (soan-jobs.js) soạn bằng Antigravity rồi trả file. Chỉ quản trị viên.
create table public.ai_soan_jobs (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null default auth.uid(),
  parent_id uuid references public.ai_soan_jobs(id) on delete set null,
  so_hs text not null default '' check (length(so_hs) <= 80),
  bien_xe text not null default '' check (length(bien_xe) <= 40),
  mau_ten text not null check (length(mau_ten) between 1 and 200),
  mau_b64 text not null check (length(mau_b64) between 100 and 4200000),
  yeu_cau text not null check (length(yeu_cau) between 1 and 4000),
  du_lieu jsonb not null default '{}'::jsonb check (pg_column_size(du_lieu) <= 60000),
  kiem jsonb not null default '[]'::jsonb check (pg_column_size(kiem) <= 8000),
  status text not null default 'pending' check (status in ('pending','running','done','check','error')),
  buoc int not null default 0,
  result text not null default '',
  ket_qua jsonb,
  docx_b64 text,
  pdf_b64 text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  done_at timestamptz
);
create index ai_soan_jobs_new on public.ai_soan_jobs (created_at desc);
create index ai_soan_jobs_wait on public.ai_soan_jobs (status, created_at) where status in ('pending','running');
create index ai_soan_jobs_parent on public.ai_soan_jobs (parent_id) where parent_id is not null;

alter table public.ai_soan_jobs enable row level security;
revoke all on public.ai_soan_jobs from anon;
grant select, insert, update, delete on public.ai_soan_jobs to authenticated;
create policy ai_soan_read on public.ai_soan_jobs for select to authenticated using ((select tasco_dir_private.is_admin()));
create policy ai_soan_insert on public.ai_soan_jobs for insert to authenticated
  with check ((select tasco_dir_private.is_admin()) and requested_by = (select auth.uid()) and status = 'pending');
create policy ai_soan_update on public.ai_soan_jobs for update to authenticated
  using ((select tasco_dir_private.is_admin())) with check ((select tasco_dir_private.is_admin()));
create policy ai_soan_delete on public.ai_soan_jobs for delete to authenticated using ((select tasco_dir_private.is_admin()));

alter publication supabase_realtime add table public.ai_soan_jobs;
