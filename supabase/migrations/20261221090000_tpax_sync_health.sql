-- Tình trạng đồng bộ TPAX tối giản cho bộ gửi thông báo trên máy Windows trung gian.
-- Bộ gửi chỉ có tài khoản Firebase, không có phiên Supabase, nên đọc qua hàm này bằng khoá công khai (anon).
-- Chỉ trả 3 giá trị: lần chạy gần nhất, lần thành công gần nhất, có lỗi hay không.
-- KHÔNG trả nội dung lỗi, số hồ sơ hay dữ liệu hồ sơ. Chỉ thêm hàm mới, không đổi bảng/chính sách cũ.
create or replace function public.tpax_sync_health()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object(
       'last_run_at', s.last_run_at,
       'last_ok_at', s.last_ok_at,
       'has_error', coalesce(s.last_error, '') <> '',
       'now', now())
     from public.tpax_sync_status s where s.key = 'claims'),
    jsonb_build_object('last_run_at', null, 'last_ok_at', null, 'has_error', false, 'now', now()));
$$;
comment on function public.tpax_sync_health() is 'Tình trạng đồng bộ TPAX (chỉ thời điểm + cờ lỗi) cho bộ gửi thông báo Windows. Không lộ nội dung lỗi hay hồ sơ.';
revoke all on function public.tpax_sync_health() from public;
grant execute on function public.tpax_sync_health() to anon, authenticated;
