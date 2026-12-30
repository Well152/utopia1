-- Aventura: o poder passou do limite do tipo integer (2.147.483.647) e o save dava erro 400.
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase, depois do 20261227010000.
-- Não apaga nenhum progresso. Rodar de novo não estraga nada.
begin;
alter table public.adventure_saves alter column power type numeric;

-- a versão antiga precisa sair, senão ficam duas com o mesmo nome e a API não sabe qual usar
drop function if exists public.adventure_save(text, jsonb, int, int, int);
create or replace function public.adventure_save(p_sid text, p_data jsonb, p_power numeric, p_best int, p_lvl int)
returns json language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cur adventure_saves;
begin
  if me is null then raise exception 'sem login'; end if;
  -- espera um wipe em andamento terminar antes de decidir
  perform pg_advisory_xact_lock_shared(20261227);
  if coalesce((p_data->>'wipeId')::bigint, 0) < adventure_season(me) then
    return json_build_object('ok', false, 'taken', true, 'wiped', true);
  end if;
  select * into cur from adventure_saves where user_id = me for update;
  if cur.user_id is null then
    insert into adventure_saves (user_id, data, power, best, lvl, session_id, rev) values (me, p_data, coalesce(p_power, 0), p_best, p_lvl, p_sid, 1);
    return json_build_object('ok', true, 'rev', 1);
  end if;
  if cur.session_id is not null and cur.session_id <> p_sid then
    return json_build_object('ok', false, 'taken', true);
  end if;
  update adventure_saves set data = p_data, power = coalesce(p_power, 0), best = p_best, lvl = p_lvl, session_id = p_sid, rev = cur.rev + 1 where user_id = me;
  return json_build_object('ok', true, 'rev', cur.rev + 1);
end $$;
revoke all on function public.adventure_save(text, jsonb, numeric, int, int) from public, anon;
grant execute on function public.adventure_save(text, jsonb, numeric, int, int) to authenticated;

create or replace function public.adventure_wipe_undo(p_wipe bigint) returns int
language plpgsql security definer set search_path = public as $$
declare o adventure_wipes; w bigint; n int;
begin
  if not adventure_is_owner() then raise exception 'sem_permissao'; end if;
  perform pg_advisory_xact_lock(20261227);
  select * into o from adventure_wipes where id = p_wipe and kind = 'wipe' and not undone for update;
  if o.id is null or not exists (select 1 from adventure_saves_backup where wipe_id = p_wipe) then raise exception 'sem_backup'; end if;
  insert into adventure_wipes (user_id, kind, by_user) values (o.user_id, 'undo', auth.uid()) returning id into w;
  delete from adventure_saves s using adventure_saves_backup b where b.wipe_id = p_wipe and b.user_id = s.user_id;
  insert into adventure_saves (user_id, data, power, best, lvl, rev)
    select b.user_id, b.save->'data', (b.save->>'power')::numeric, (b.save->>'best')::int, (b.save->>'lvl')::int, (b.save->>'rev')::bigint
    from adventure_saves_backup b join auth.users a on a.id = b.user_id where b.wipe_id = p_wipe;
  get diagnostics n = row_count;
  -- a pontuação da arena só muda com esta chave ligada
  perform set_config('adventure.arena', 'on', true);
  update adventure_saves s set rating = (b.save->>'rating')::int, wins = (b.save->>'wins')::int, losses = (b.save->>'losses')::int
    from adventure_saves_backup b where b.wipe_id = p_wipe and b.user_id = s.user_id;
  perform set_config('adventure.arena', 'off', true);
  update adventure_saves s set data = s.data || jsonb_build_object('wipeId', w), session_id = null where o.user_id is null or s.user_id = o.user_id;
  update market_listings set status = 'open' where id = any(o.market_open) and status = 'cancelled';
  update market_listings set collected = false where id = any(o.market_unpaid);
  update adventure_wipes set undone = true where id = p_wipe;
  update adventure_wipes set players = n where id = w;
  return n;
end $$;
commit;
notify pgrst, 'reload schema';
select 'ok' as resultado;
