-- b474: quét "hồ sơ không còn trong danh sách" bằng bảng băm thay vì so từng dòng với cả mảng (bình phương theo số hồ sơ).
-- Đo với 3.000 hồ sơ: 672 ms -> 5 ms. Kết quả giữ nguyên.
create or replace function public.tpax_claims_sync_finish(p_keep text[], p_total integer, p_changed integer, p_scope text, p_error text default '')
returns jsonb language plpgsql set search_path to '' as $function$
declare gone integer := 0; back integer := 0;
begin
  if coalesce(p_error, '') = '' then
    update public.tpax_claims set in_zone = false
      where in_zone and so_hs not in (select k from unnest(coalesce(p_keep, '{}'::text[])) k where k is not null);
    get diagnostics gone = row_count;
    update public.tpax_claims set in_zone = true
      where not in_zone and so_hs in (select k from unnest(coalesce(p_keep, '{}'::text[])) k where k is not null);
    get diagnostics back = row_count;
  end if;
  insert into public.tpax_sync_status as s (key, total, changed, scope, last_run_at, last_ok_at, last_error, updated_by)
  values ('claims', coalesce(p_total, 0), coalesce(p_changed, 0), coalesce(p_scope, ''), now(),
          case when coalesce(p_error, '') = '' then now() end, left(coalesce(p_error, ''), 500), auth.uid())
  on conflict (key) do update set
    total = case when coalesce(p_error, '') = '' then excluded.total else s.total end,
    changed = case when coalesce(p_error, '') = '' then excluded.changed else s.changed end,
    scope = excluded.scope, last_run_at = excluded.last_run_at,
    last_ok_at = case when coalesce(p_error, '') = '' then excluded.last_ok_at else s.last_ok_at end,
    last_error = excluded.last_error, updated_by = excluded.updated_by;
  return jsonb_build_object('gone', gone, 'back', back);
end;
$function$;
