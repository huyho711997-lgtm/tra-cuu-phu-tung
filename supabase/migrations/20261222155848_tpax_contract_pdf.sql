-- Add read-only contract PDF job. Preserve the actual existing allowlist (including any other deployed jobs).
-- Existing admin-only RLS remains unchanged. The result is encrypted for the requester's transient key.
do $$
declare expr text;
begin
  select pg_get_expr(conbin, conrelid) into expr
  from pg_constraint where conrelid='public.tpax_jobs'::regclass and conname='tpax_jobs_kind_check';
  if expr is null then raise exception 'Missing tpax_jobs_kind_check'; end if;
  if position('contract_pdf' in expr)=0 then
    alter table public.tpax_jobs drop constraint tpax_jobs_kind_check;
    execute format('alter table public.tpax_jobs add constraint tpax_jobs_kind_check check ((%s) or kind = %L)',expr,'contract_pdf');
  end if;
end $$;
