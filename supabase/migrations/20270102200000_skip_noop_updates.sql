-- b482: giảm egress. Webapp "Đẩy sang Supabase" ghi lại toàn bộ bảng mỗi lần (chỉ đổi synced_at), mà các bảng này bật Realtime
-- nên mỗi dòng bị phát lại cho mọi máy đang mở. Trigger bỏ qua UPDATE khi ngoài các cột thời gian / người sửa không có gì đổi.
create or replace function public.tasco_skip_noop_update() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if (to_jsonb(new) - 'synced_at' - 'updated_at' - 'updated_by') = (to_jsonb(old) - 'synced_at' - 'updated_at' - 'updated_by') then
    return null; -- không đổi gì: không ghi, không sinh tin Realtime
  end if;
  return new;
end $$;

drop trigger if exists tasco_skip_noop on public.tasco_claims_mirror;
create trigger tasco_skip_noop before update on public.tasco_claims_mirror for each row execute function public.tasco_skip_noop_update();
drop trigger if exists tasco_skip_noop on public.tasco_duty_shifts;
create trigger tasco_skip_noop before update on public.tasco_duty_shifts for each row execute function public.tasco_skip_noop_update();
drop trigger if exists tasco_skip_noop on public.tasco_contacts;
create trigger tasco_skip_noop before update on public.tasco_contacts for each row execute function public.tasco_skip_noop_update();
