create table public.tpax_zalo_cfg (
  id int primary key default 1 check (id = 1),
  auto_gui boolean not null default false,
  ev_bao_lanh boolean not null default true,
  ev_pa boolean not null default false,
  ev_tien_do boolean not null default false,
  gio_tu text not null default '07:30', gio_den text not null default '17:30',
  cho_phut int not null default 5 check (cho_phut between 1 and 120),
  toi_da int not null default 20 check (toi_da between 1 and 100),
  bat_luc timestamptz not null default now()
);
insert into public.tpax_zalo_cfg (id) values (1);
alter table public.tpax_zalo_cfg enable row level security;
create policy cfg_admin on public.tpax_zalo_cfg for all to authenticated using (public.is_admin()) with check (public.is_admin());

create function public.tpax_zalo_cfg_bat() returns trigger language plpgsql set search_path = public as $$
begin
  if new.auto_gui and not old.auto_gui then new.bat_luc := now(); end if;
  return new;
end $$;
create trigger tpax_zalo_cfg_bat before update on public.tpax_zalo_cfg for each row execute function public.tpax_zalo_cfg_bat();

create table public.tpax_zalo_bao (
  id bigint generated always as identity primary key,
  so_hs text not null,
  loai text not null check (loai in ('bao_lanh','pa')),
  text text,
  trang_thai text not null default 'moi' check (trang_thai in ('moi','da_gui','bo_qua')),
  tao_luc timestamptz not null default now(),
  gui_luc timestamptz,
  unique (so_hs, loai)
);
alter table public.tpax_zalo_bao enable row level security;
create policy bao_admin on public.tpax_zalo_bao for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Hồ sơ VỪA chuyển sang đã duyệt phương án / bảo lãnh. Lỗi ở đây không được làm hỏng đồng bộ TPAX.
create function public.tpax_zalo_bao_moi() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.in_zone and new.ma_trang_thai is distinct from old.ma_trang_thai and new.ma_trang_thai in ('TPAX/TTHS/07','TPAX/TTHS/11') then
      insert into tpax_zalo_bao (so_hs, loai) values (new.so_hs, case when new.ma_trang_thai = 'TPAX/TTHS/11' then 'bao_lanh' else 'pa' end)
      on conflict (so_hs, loai) do nothing;
      if new.ma_trang_thai = 'TPAX/TTHS/11' then
        update tpax_zalo_bao set trang_thai = 'bo_qua' where so_hs = new.so_hs and loai = 'pa' and trang_thai = 'moi';
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
revoke execute on function public.tpax_zalo_bao_moi() from public, anon, authenticated;
create trigger tpax_zalo_bao_moi after update on public.tpax_claims for each row execute function public.tpax_zalo_bao_moi();
alter publication supabase_realtime add table public.tpax_zalo_bao;
