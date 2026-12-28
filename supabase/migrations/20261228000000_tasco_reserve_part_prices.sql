-- Giá phụ tùng thường duyệt theo đúng tên + hãng + dòng xe, ưu tiên năm sản xuất ±2, 50 báo giá mới nhất. Chạy theo quyền người gọi (RLS).
create or replace function public.tasco_reserve_part_prices(p_hang text, p_hieu text, p_nam int, p_names text[])
returns table(name text, price numeric, n int)
language sql stable security invoker set search_path = '' as $$
  with w as (select distinct lower(btrim(x)) as k from unnest(p_names[1:200]) x where btrim(x) <> ''),
  r as (
    select w.k, l.gia_duyet::numeric as p, l.ngay_bao_gia,
           (coalesce(p_nam,0) > 0 and l.nam_sx::text ~ '^\d{4}$' and abs(l.nam_sx::text::int - p_nam) <= 2) as near
    from public.lich_su_bao_gia l join w on lower(btrim(l.ten_phu_tung)) = w.k
    where l._kgpt_ai_brand_key = p_hang and l._kgpt_ai_model_key = p_hieu and l.gia_duyet > 0 and not coalesce(l.is_duplicate_import,false)
  ),
  f as (select r.*, bool_or(near) over (partition by k) as has_near from r),
  s as (select k, p, row_number() over (partition by k order by ngay_bao_gia desc nulls last) as rn from f where near or not has_near)
  select k, round((percentile_cont(0.5) within group (order by p))::numeric), count(*)::int from s where rn <= 50 group by k
$$;
revoke all on function public.tasco_reserve_part_prices(text,text,int,text[]) from public, anon;
grant execute on function public.tasco_reserve_part_prices(text,text,int,text[]) to authenticated;
