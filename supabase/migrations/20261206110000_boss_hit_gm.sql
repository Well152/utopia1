-- Chefe Mundial: jogadores até 0,5% da vida por golpe; dono/GM até 5% (consegue derrubar sozinho)
create or replace function public.explore_boss_hit(p_dmg bigint) returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss; me uuid := auth.uid(); prev timestamptz; d bigint; cap bigint; staff boolean;
begin
  if me is null then raise exception 'login'; end if;
  b := explore_boss_state();
  if not b.alive or p_dmg <= 0 then return b; end if;
  select last_at into prev from explore_boss_dmg where kill_no = b.kill_no and user_id = me;
  if prev is not null and now() - prev < interval '600 milliseconds' then return b; end if;
  staff := exists (select 1 from user_roles where user_id = me and role::text in ('owner','gm'));
  cap := greatest(1, b.max_hp / (case when staff then 20 else 200 end));
  d := least(p_dmg, cap, b.hp);
  insert into explore_boss_dmg (kill_no, user_id, dmg, hits, last_at) values (b.kill_no, me, d, 1, now())
    on conflict (kill_no, user_id) do update set dmg = explore_boss_dmg.dmg + d, hits = explore_boss_dmg.hits + 1, last_at = now();
  update explore_boss set hp = hp - d where id = 1 returning * into b;
  if b.hp <= 0 then
    update explore_boss set alive = false, killed_at = now(), last_killer = me, lvl = lvl + 1,
      spawn_at = now() + interval '20 minutes' where id = 1 returning * into b;
  end if;
  return b;
end $$;
select 'ok' as status;
