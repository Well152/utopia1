-- ================= Modo Exploração: chefe mundial compartilhado + equipes =================
create table if not exists public.explore_boss (
  id int primary key default 1 check (id = 1),
  kill_no int not null default 1,
  lvl int not null default 1,
  hp bigint not null,
  max_hp bigint not null,
  alive boolean not null default true,
  spawn_at timestamptz not null default now(),
  killed_at timestamptz,
  last_killer uuid
);
insert into public.explore_boss (id, hp, max_hp) values (1, 25000000, 25000000) on conflict (id) do nothing;

create table if not exists public.explore_boss_dmg (
  kill_no int not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  dmg bigint not null default 0,
  hits int not null default 0,
  last_at timestamptz not null default now(),
  primary key (kill_no, user_id)
);

create table if not exists public.explore_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 24),
  leader uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.explore_team_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  team_id uuid not null references public.explore_teams(id) on delete cascade,
  joined_at timestamptz not null default now()
);

alter table public.explore_boss enable row level security;
alter table public.explore_boss_dmg enable row level security;
alter table public.explore_teams enable row level security;
alter table public.explore_team_members enable row level security;
drop policy if exists "eb_read" on public.explore_boss;
create policy "eb_read" on public.explore_boss for select to authenticated using (true);
drop policy if exists "ebd_read" on public.explore_boss_dmg;
create policy "ebd_read" on public.explore_boss_dmg for select to authenticated using (true);
drop policy if exists "et_read" on public.explore_teams;
create policy "et_read" on public.explore_teams for select to authenticated using (true);
drop policy if exists "etm_read" on public.explore_team_members;
create policy "etm_read" on public.explore_team_members for select to authenticated using (true);

-- estado do chefe (renasce sozinho quando passa a hora)
create or replace function public.explore_boss_state() returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss;
begin
  select * into b from explore_boss where id = 1 for update;
  if not b.alive and now() >= b.spawn_at then
    update explore_boss set alive = true, kill_no = kill_no + 1,
      max_hp = (25000000 * power(1.25, lvl - 1))::bigint, hp = (25000000 * power(1.25, lvl - 1))::bigint,
      killed_at = null where id = 1 returning * into b;
  end if;
  return b;
end $$;

-- golpe no chefe: soma o dano (com limite por segundo para evitar trapaça)
create or replace function public.explore_boss_hit(p_dmg bigint) returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss; me uuid := auth.uid(); prev timestamptz; d bigint; cap bigint;
begin
  if me is null then raise exception 'login'; end if;
  b := explore_boss_state();
  if not b.alive or p_dmg <= 0 then return b; end if;
  select last_at into prev from explore_boss_dmg where kill_no = b.kill_no and user_id = me;
  if prev is not null and now() - prev < interval '700 milliseconds' then return b; end if;
  cap := greatest(1, b.max_hp / 400);          -- no máximo 0,25% da vida por golpe (≈1 s)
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

-- minha posição no ranking de dano de uma luta
create or replace function public.explore_boss_rank(p_kill int)
returns table (dmg bigint, rank int, players int, total bigint)
language sql security definer set search_path = public as $$
  with r as (
    select user_id, dmg, rank() over (order by dmg desc)::int as rk from explore_boss_dmg where kill_no = p_kill
  )
  select coalesce((select dmg from r where user_id = auth.uid()), 0),
         coalesce((select rk from r where user_id = auth.uid()), 0),
         (select count(*)::int from r),
         (select coalesce(sum(dmg), 0)::bigint from r);
$$;

-- equipes (até 5 pessoas)
create or replace function public.explore_team_create(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'login'; end if;
  delete from explore_team_members where user_id = me;
  delete from explore_teams where leader = me;
  insert into explore_teams (name, leader) values (left(trim(p_name), 24), me) returning id into t;
  insert into explore_team_members (user_id, team_id) values (me, t);
  return t;
end $$;

create or replace function public.explore_team_join(p_team uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'login'; end if;
  if not exists (select 1 from explore_teams where id = p_team) then return false; end if;
  select count(*) into n from explore_team_members where team_id = p_team;
  if n >= 5 then return false; end if;
  perform public.explore_team_leave();
  insert into explore_team_members (user_id, team_id) values (me, p_team);
  return true;
end $$;

create or replace function public.explore_team_leave() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t uuid; nl uuid;
begin
  select team_id into t from explore_team_members where user_id = me;
  if t is null then return; end if;
  delete from explore_team_members where user_id = me;
  if not exists (select 1 from explore_team_members where team_id = t) then
    delete from explore_teams where id = t;
  elsif exists (select 1 from explore_teams where id = t and leader = me) then
    select user_id into nl from explore_team_members where team_id = t order by joined_at limit 1;
    update explore_teams set leader = nl where id = t;
  end if;
end $$;

grant execute on function public.explore_boss_state(), public.explore_boss_hit(bigint), public.explore_boss_rank(int),
  public.explore_team_create(text), public.explore_team_join(uuid), public.explore_team_leave() to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='explore_boss') then
    alter publication supabase_realtime add table public.explore_boss; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='explore_team_members') then
    alter publication supabase_realtime add table public.explore_team_members; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='explore_teams') then
    alter publication supabase_realtime add table public.explore_teams; end if;
end $$;

-- mural aceita as raridades novas e as origens da exploração
alter table public.adventure_feed drop constraint if exists adventure_feed_rarity_check;
alter table public.adventure_feed add constraint adventure_feed_rarity_check check (rarity between 3 and 10);
alter table public.adventure_feed drop constraint if exists adventure_feed_source_check;
alter table public.adventure_feed add constraint adventure_feed_source_check check (source in ('drop','bau','cubo','invocacao','loja','chefe','exploracao','mundial'));

select * from public.explore_boss_state();
