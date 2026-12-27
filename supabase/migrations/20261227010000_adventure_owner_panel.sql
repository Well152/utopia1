-- Aventura: painel do dono (presentes, wipe com backup e desfazer, consumo do banco)
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase. Rodar de novo não estraga nada.

create or replace function public.adventure_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role::text = 'owner');
$$;
grant execute on function public.adventure_is_owner() to authenticated;

/* ------------------------------ presentes ------------------------------ */
create table if not exists public.adventure_gifts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  gift jsonb not null,
  note text,
  sent_by uuid,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  cancelled_at timestamptz
);
create index if not exists adventure_gifts_pending on public.adventure_gifts (user_id) where claimed_at is null and cancelled_at is null;
create index if not exists adventure_gifts_created on public.adventure_gifts (created_at desc);
alter table public.adventure_gifts enable row level security;
revoke insert, update, delete on public.adventure_gifts from anon, authenticated;
grant select on public.adventure_gifts to authenticated;
drop policy if exists "adventure_gifts_read" on public.adventure_gifts;
create policy "adventure_gifts_read" on public.adventure_gifts for select to authenticated
  using (user_id = auth.uid() or public.adventure_is_owner());

create or replace function public.adventure_gift_send(p_users uuid[], p_all boolean, p_gift jsonb, p_note text default null)
returns int language plpgsql security definer set search_path = public as $$
declare k text := p_gift->>'kind'; amt numeric; it jsonb := p_gift->'item'; n int;
begin
  if not adventure_is_owner() then raise exception 'sem_permissao'; end if;
  if k is null or k not in ('item','gold','potions','tickets','protect','mat','chest','pet') then raise exception 'presente_invalido'; end if;
  if k = 'item' then
    if it is null
      or coalesce(it->>'slot','') not in ('weapon','helm','armor','gloves','boots','ring','amulet')
      or coalesce((it->>'r')::int, -1) not between 0 and 10
      or coalesce((it->>'plus')::int, 0) not between 0 and 15
      or coalesce((it->>'lvl')::int, 1) not between 1 and 500
    then raise exception 'item_invalido'; end if;
  elsif k <> 'pet' then
    amt := (p_gift->>'amount')::numeric;
    if amt is null or amt < 1 or amt > (case when k = 'gold' then 1000000000000 else 10000 end) then raise exception 'quantidade_invalida'; end if;
  end if;
  insert into adventure_gifts (user_id, gift, note, sent_by)
  select u, p_gift, nullif(left(trim(coalesce(p_note, '')), 200), ''), auth.uid()
  from (
    select s.user_id as u from adventure_saves s where p_all
    union
    select a.id from auth.users a where not coalesce(p_all, false) and a.id = any(p_users)
  ) x;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.adventure_gift_ack(p_ids bigint[]) returns void
language sql security definer set search_path = public as $$
  update adventure_gifts set claimed_at = now()
  where id = any(p_ids) and user_id = auth.uid() and claimed_at is null and cancelled_at is null;
$$;

create or replace function public.adventure_gift_cancel(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not adventure_is_owner() then raise exception 'sem_permissao'; end if;
  update adventure_gifts set cancelled_at = now() where id = p_id and claimed_at is null and cancelled_at is null;
  return found;
end $$;

/* ------------------------- wipe (com backup) ------------------------- */
create table if not exists public.adventure_wipes (
  id bigserial primary key,
  user_id uuid,                       -- null = todos os jogadores
  kind text not null default 'wipe' check (kind in ('wipe','undo')),
  undone boolean not null default false,
  players int not null default 0,
  market_open bigint[] not null default '{}',
  market_unpaid bigint[] not null default '{}',
  by_user uuid,
  created_at timestamptz not null default now()
);
create table if not exists public.adventure_saves_backup (
  wipe_id bigint not null references public.adventure_wipes(id) on delete cascade,
  user_id uuid not null,
  save jsonb not null,                -- a linha inteira de adventure_saves
  primary key (wipe_id, user_id)
);
alter table public.adventure_wipes enable row level security;
alter table public.adventure_saves_backup enable row level security;
revoke all on public.adventure_wipes, public.adventure_saves_backup from anon, authenticated;

-- número da temporada que vale para um jogador: saves mais antigos que isso são recusados
create or replace function public.adventure_season(p_user uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(max(id), 0) from adventure_wipes where user_id is null or user_id = p_user;
$$;
revoke execute on function public.adventure_season(uuid) from public, anon, authenticated;

create or replace function public.adventure_claim(p_sid text)
returns json language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r adventure_saves;
begin
  if me is null then raise exception 'sem login'; end if;
  update adventure_saves set session_id = p_sid where user_id = me returning * into r;
  return json_build_object('data', r.data, 'rev', r.rev, 'wipe', adventure_season(me));
end $$;

create or replace function public.adventure_save(p_sid text, p_data jsonb, p_power int, p_best int, p_lvl int)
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
    insert into adventure_saves (user_id, data, power, best, lvl, session_id, rev) values (me, p_data, p_power, p_best, p_lvl, p_sid, 1);
    return json_build_object('ok', true, 'rev', 1);
  end if;
  if cur.session_id is not null and cur.session_id <> p_sid then
    return json_build_object('ok', false, 'taken', true);
  end if;
  update adventure_saves set data = p_data, power = p_power, best = p_best, lvl = p_lvl, session_id = p_sid, rev = cur.rev + 1 where user_id = me;
  return json_build_object('ok', true, 'rev', cur.rev + 1);
end $$;

-- p_user null = todo mundo. p_confirm precisa ser WIPE.
create or replace function public.adventure_wipe(p_user uuid, p_confirm text) returns json
language plpgsql security definer set search_path = public as $$
declare w bigint; n int; op bigint[]; un bigint[];
begin
  if not adventure_is_owner() then raise exception 'sem_permissao'; end if;
  if p_confirm is distinct from 'WIPE' then raise exception 'confirmacao'; end if;
  perform pg_advisory_xact_lock(20261227);
  insert into adventure_wipes (user_id, by_user) values (p_user, auth.uid()) returning id into w;
  insert into adventure_saves_backup (wipe_id, user_id, save)
    select w, s.user_id, to_jsonb(s) from adventure_saves s where p_user is null or s.user_id = p_user;
  get diagnostics n = row_count;
  with x as (update market_listings set status = 'cancelled' where status = 'open' and (p_user is null or seller = p_user) returning id)
    select coalesce(array_agg(id), '{}') into op from x;
  with x as (update market_listings set collected = true where status = 'sold' and not collected and (p_user is null or seller = p_user) returning id)
    select coalesce(array_agg(id), '{}') into un from x;
  update adventure_gifts set cancelled_at = now() where claimed_at is null and cancelled_at is null and (p_user is null or user_id = p_user);
  delete from adventure_saves s where p_user is null or s.user_id = p_user;
  update adventure_wipes set players = n, market_open = op, market_unpaid = un where id = w;
  -- guarda só os 3 últimos backups, para não encher o banco
  delete from adventure_saves_backup where wipe_id not in (select id from adventure_wipes where kind = 'wipe' order by id desc limit 3);
  return json_build_object('id', w, 'players', n);
end $$;

-- devolve os saves de antes do wipe (o que foi jogado depois é perdido)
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
    select b.user_id, b.save->'data', (b.save->>'power')::int, (b.save->>'best')::int, (b.save->>'lvl')::int, (b.save->>'rev')::bigint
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

/* ------------------------- consumo do sistema ------------------------- */
create or replace function public.adventure_system_stats() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not adventure_is_owner() then raise exception 'sem_permissao'; end if;
  return json_build_object(
    'db_bytes', pg_database_size(current_database()),
    'tables', (select coalesce(json_agg(t), '[]') from (
      select c.relname as name, pg_total_relation_size(c.oid) as bytes, greatest(c.reltuples, 0)::bigint as rows,
             coalesce(st.n_tup_ins + st.n_tup_upd + st.n_tup_del, 0) as writes,
             coalesce(st.seq_tup_read + st.idx_tup_fetch, 0) as reads
      from pg_class c join pg_namespace n on n.oid = c.relnamespace left join pg_stat_user_tables st on st.relid = c.oid
      where n.nspname = 'public' and c.relkind = 'r' order by 2 desc limit 15) t),
    'players', (select json_build_object(
      'total', count(*), 'day', count(*) filter (where updated_at > now() - interval '1 day'),
      'week', count(*) filter (where updated_at > now() - interval '7 days'),
      'save_bytes', coalesce(sum(octet_length(data::text)), 0), 'gold', coalesce(sum((data->>'gold')::numeric), 0)) from adventure_saves),
    'top', (select coalesce(json_agg(t), '[]') from (
      select s.user_id, octet_length(s.data::text) as bytes, s.rev, s.power, s.best, coalesce((s.data->>'gold')::numeric, 0) as gold, s.updated_at
      from adventure_saves s order by octet_length(s.data::text)::numeric * greatest(s.rev, 1) desc limit 10) t),
    'market_open', (select count(*) from market_listings where status = 'open'),
    'wipes', (select coalesce(json_agg(t), '[]') from (
      select w.id, w.user_id, w.kind, w.undone, w.players, w.created_at,
             exists (select 1 from adventure_saves_backup b where b.wipe_id = w.id) as has_backup
      from adventure_wipes w order by w.id desc limit 8) t)
  );
end $$;

revoke execute on function public.adventure_gift_send(uuid[], boolean, jsonb, text), public.adventure_gift_ack(bigint[]), public.adventure_gift_cancel(bigint),
  public.adventure_wipe(uuid, text), public.adventure_wipe_undo(bigint), public.adventure_system_stats() from public, anon;
grant execute on function public.adventure_gift_send(uuid[], boolean, jsonb, text), public.adventure_gift_ack(bigint[]), public.adventure_gift_cancel(bigint),
  public.adventure_wipe(uuid, text), public.adventure_wipe_undo(bigint), public.adventure_system_stats() to authenticated;

/* ---------- mural: aceita itens fabricados na Oficina ---------- */
alter table public.adventure_feed drop constraint if exists adventure_feed_source_check;
alter table public.adventure_feed add constraint adventure_feed_source_check
  check (source in ('drop','bau','cubo','invocacao','loja','oficina','chefe','exploracao','mundial'));

select 'ok' as resultado;
