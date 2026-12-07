-- Vários mapas de Exploração, cada um com seu Chefe Mundial
alter table public.explore_boss drop constraint if exists explore_boss_id_check;
alter table public.explore_boss add column if not exists base_hp bigint not null default 25000000;
insert into public.explore_boss (id, hp, max_hp, base_hp) values (2, 200000000, 200000000, 200000000) on conflict (id) do nothing;
insert into public.explore_boss (id, hp, max_hp, base_hp) values (3, 1500000000, 1500000000, 1500000000) on conflict (id) do nothing;

alter table public.explore_boss_dmg add column if not exists map int not null default 1;
alter table public.explore_boss_dmg drop constraint if exists explore_boss_dmg_pkey;
alter table public.explore_boss_dmg add primary key (map, kill_no, user_id);

drop function if exists public.explore_boss_hit(bigint);
drop function if exists public.explore_boss_rank(int);
drop function if exists public.explore_boss_state();

create or replace function public.explore_boss_state(p_map int default 1) returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss;
begin
  select * into b from explore_boss where id = p_map for update;
  if b.id is null then return null; end if;
  if not b.alive and now() >= b.spawn_at then
    update explore_boss set alive = true, kill_no = kill_no + 1,
      max_hp = (base_hp * power(1.25, lvl - 1))::bigint, hp = (base_hp * power(1.25, lvl - 1))::bigint,
      killed_at = null where id = p_map returning * into b;
  end if;
  return b;
end $$;

create or replace function public.explore_boss_hit(p_dmg bigint, p_map int default 1) returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss; me uuid := auth.uid(); prev timestamptz; d bigint; cap bigint; staff boolean;
begin
  if me is null then raise exception 'login'; end if;
  b := explore_boss_state(p_map);
  if b.id is null or not b.alive or p_dmg <= 0 then return b; end if;
  select last_at into prev from explore_boss_dmg where map = p_map and kill_no = b.kill_no and user_id = me;
  if prev is not null and now() - prev < interval '600 milliseconds' then return b; end if;
  staff := exists (select 1 from user_roles where user_id = me and role::text in ('owner','gm'));
  cap := greatest(1, b.max_hp / (case when staff then 20 else 200 end));
  d := least(p_dmg, cap, b.hp);
  insert into explore_boss_dmg (map, kill_no, user_id, dmg, hits, last_at) values (p_map, b.kill_no, me, d, 1, now())
    on conflict (map, kill_no, user_id) do update set dmg = explore_boss_dmg.dmg + d, hits = explore_boss_dmg.hits + 1, last_at = now();
  update explore_boss set hp = hp - d where id = p_map returning * into b;
  if b.hp <= 0 then
    update explore_boss set alive = false, killed_at = now(), last_killer = me, lvl = lvl + 1,
      spawn_at = now() + interval '20 minutes' where id = p_map returning * into b;
  end if;
  return b;
end $$;

create or replace function public.explore_boss_rank(p_kill int, p_map int default 1)
returns table (dmg bigint, rank int, players int, total bigint)
language sql security definer set search_path = public as $$
  with r as (
    select user_id, dmg, rank() over (order by dmg desc)::int as rk from explore_boss_dmg where map = p_map and kill_no = p_kill
  )
  select coalesce((select dmg from r where user_id = auth.uid()), 0),
         coalesce((select rk from r where user_id = auth.uid()), 0),
         (select count(*)::int from r),
         (select coalesce(sum(dmg), 0)::bigint from r);
$$;
grant execute on function public.explore_boss_state(int), public.explore_boss_hit(bigint, int), public.explore_boss_rank(int, int) to authenticated;
select id, hp, base_hp, alive from public.explore_boss order by id;
