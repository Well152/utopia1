-- Mapa 4: Ilha dos Ninjas (chefe mundial 4, chefe do GM 14, Sala Secreta 24)
insert into public.explore_boss (id, hp, max_hp, base_hp) values (4, 60000000, 60000000, 60000000) on conflict (id) do nothing;
insert into public.explore_boss (id, hp, max_hp, base_hp, alive, spawn_at) values
  (14, 250000000, 250000000, 250000000, false, 'infinity'),
  (24, 100000000, 100000000, 100000000, false, 'infinity')
on conflict (id) do nothing;

create or replace function public.secret_box_roll(p_map int, p_kill int) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b public.explore_boss; w boolean; prev boolean;
begin
  if me is null then raise exception 'login'; end if;
  if p_map < 21 or p_map > 24 then return false; end if;
  select won into prev from secret_rolls where map = p_map and kill_no = p_kill and user_id = me;
  if prev is not null then return prev; end if;
  select * into b from explore_boss where id = p_map;
  if b.id is null or (b.kill_no = p_kill and b.alive) or p_kill > b.kill_no then return false; end if;
  if not exists (select 1 from explore_boss_dmg where map = p_map and kill_no = p_kill and user_id = me and dmg > 0) then return false; end if;
  w := random() < 0.05;
  insert into secret_rolls (map, kill_no, user_id, won) values (p_map, p_kill, me, w);
  if w then
    insert into hero_grants (user_id, hero, source, ref, note)
    values (me, 'rubi', 'sala_secreta', 'secret:' || p_map || ':' || p_kill || ':' || me::text, 'Caixa da Rubi (Sala Secreta)')
    on conflict (ref) do nothing;
  end if;
  return w;
end $$;
grant execute on function public.secret_box_roll(int, int) to authenticated;

select id, alive, max_hp from public.explore_boss where id in (4, 14, 24) order by id;
