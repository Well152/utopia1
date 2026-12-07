-- Chefe invocado pelo GM (um por mapa: ids 11, 12, 13). Não renasce sozinho.
insert into public.explore_boss (id, hp, max_hp, base_hp, alive, spawn_at) values
  (11, 100000000, 100000000, 100000000, false, 'infinity'),
  (12, 800000000, 800000000, 800000000, false, 'infinity'),
  (13, 6000000000, 6000000000, 6000000000, false, 'infinity')
on conflict (id) do nothing;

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
      spawn_at = case when p_map > 10 then 'infinity'::timestamptz else now() + interval '20 minutes' end
    where id = p_map returning * into b;
  end if;
  return b;
end $$;

-- só dono/GM invoca
create or replace function public.gm_boss_summon(p_map int) returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss;
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text in ('owner','gm')) then raise exception 'sem_permissao'; end if;
  update explore_boss set alive = true, kill_no = kill_no + 1, killed_at = null,
    max_hp = (base_hp * power(1.25, lvl - 1))::bigint, hp = (base_hp * power(1.25, lvl - 1))::bigint
  where id = 10 + p_map and not alive returning * into b;
  if b.id is null then select * into b from explore_boss where id = 10 + p_map; end if;
  return b;
end $$;
grant execute on function public.gm_boss_summon(int) to authenticated;
select id, alive, max_hp from public.explore_boss order by id;
