-- Tài liệu đính kèm hồ sơ TPAX (tệp nằm trên Google Drive của admin; bảng này chỉ giữ danh sách + trạng thái đưa vào TPAX).
create table if not exists public.tpax_claim_files (
  id uuid primary key default gen_random_uuid(),
  so_hs text not null references public.tpax_claims(so_hs) on delete cascade on update cascade,
  category text not null check (category in ('ho_so','ton_that')),
  name text not null check (char_length(name) between 1 and 200),
  mime text not null check (mime ~ '^(image|video)/[a-z0-9.+-]{1,40}$' or mime = 'application/pdf'),
  size bigint not null check (size > 0),
  drive_file_id text not null unique check (drive_file_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  folder_url text,
  uploaded_by uuid not null default auth.uid(),
  uploaded_by_email text,
  created_at timestamptz not null default now(),
  tpax_status text not null default 'pending' check (tpax_status in ('pending','done','error')),
  tpax_note text,
  tpax_at timestamptz
);
create index if not exists tpax_claim_files_so_hs_idx on public.tpax_claim_files (so_hs, category, created_at);
alter table public.tpax_claim_files enable row level security;
revoke all on public.tpax_claim_files from anon;
grant select, insert, update, delete on public.tpax_claim_files to authenticated;

drop policy if exists tpax_claim_files_select on public.tpax_claim_files;
create policy tpax_claim_files_select on public.tpax_claim_files for select to authenticated
  using (tasco_dir_private.is_active() and tasco_dir_private.has_feature('progress'));
drop policy if exists tpax_claim_files_insert on public.tpax_claim_files;
create policy tpax_claim_files_insert on public.tpax_claim_files for insert to authenticated
  with check (tasco_dir_private.is_active() and tasco_dir_private.has_feature('progress') and uploaded_by = auth.uid() and tpax_status = 'pending');
drop policy if exists tpax_claim_files_update on public.tpax_claim_files;
create policy tpax_claim_files_update on public.tpax_claim_files for update to authenticated
  using (tasco_dir_private.is_admin()) with check (tasco_dir_private.is_admin());
drop policy if exists tpax_claim_files_delete on public.tpax_claim_files;
create policy tpax_claim_files_delete on public.tpax_claim_files for delete to authenticated
  using (tasco_dir_private.is_admin() or (uploaded_by = auth.uid() and tpax_status = 'pending'));

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='tpax_claim_files') then
    alter publication supabase_realtime add table public.tpax_claim_files;
  end if;
exception when undefined_object then null; end $$;
