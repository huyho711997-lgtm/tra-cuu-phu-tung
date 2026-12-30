-- b444: app nhận câu gara hỏi ngay (realtime); RLS chỉ admin vẫn áp dụng
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='tpax_zalo_hoi') then
    alter publication supabase_realtime add table public.tpax_zalo_hoi;
  end if;
end $$;
