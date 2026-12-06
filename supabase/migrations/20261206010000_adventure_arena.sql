-- Aventura: save de cada membro + Arena (batalhas entre membros)
create table if not exists public.adventure_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  power integer not null default 0,
  best integer not null default 1,
  lvl integer not null default 1,
  rating integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.adventure_saves enable row level security;

drop policy if exists "adv saves visiveis" on public.adventure_saves;
create policy "adv saves visiveis" on public.adventure_saves for select to authenticated using (true);
drop policy if exists "adv save proprio insert" on public.adventure_saves;
create policy "adv save proprio insert" on public.adventure_saves for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "adv save proprio update" on public.adventure_saves;
create policy "adv save proprio update" on public.adventure_saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- o próprio usuário não pode mexer na pontuação da arena direto
create or replace function public.adventure_protect_rating() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.rating := 1000; new.wins := 0; new.losses := 0;
  elsif coalesce(current_setting('adventure.arena', true), '') <> 'on' then
    new.rating := old.rating; new.wins := old.wins; new.losses := old.losses;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists adventure_protect_rating on public.adventure_saves;
create trigger adventure_protect_rating before insert or update on public.adventure_saves
for each row execute function public.adventure_protect_rating();

create table if not exists public.arena_battles (
  id uuid primary key default gen_random_uuid(),
  attacker uuid not null references auth.users(id) on delete cascade,
  defender uuid not null references auth.users(id) on delete cascade,
  attacker_won boolean not null,
  delta integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.arena_battles enable row level security;
drop policy if exists "arena visivel" on public.arena_battles;
create policy "arena visivel" on public.arena_battles for select to authenticated using (true);
create index if not exists arena_battles_created on public.arena_battles (created_at desc);

-- registra o resultado (pontuação Elo), com limite de 30 batalhas por dia e 20s entre elas
create or replace function public.arena_result(p_defender uuid, p_won boolean)
returns json language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  ra integer; rd integer; ea float; k integer := 32; d integer; today_count integer; last_at timestamptz;
begin
  if me is null or p_defender = me then raise exception 'batalha inválida'; end if;
  select count(*), max(created_at) into today_count, last_at from arena_battles
    where attacker = me and created_at > now() - interval '1 day';
  if today_count >= 30 then raise exception 'Limite de 30 batalhas por dia'; end if;
  if last_at is not null and last_at > now() - interval '20 seconds' then raise exception 'Espere alguns segundos'; end if;
  select rating into ra from adventure_saves where user_id = me;
  select rating into rd from adventure_saves where user_id = p_defender;
  if ra is null or rd is null then raise exception 'perfil não encontrado'; end if;
  ea := 1.0 / (1 + power(10, (rd - ra) / 400.0));
  d := greatest(1, round(k * ((case when p_won then 1 else 0 end) - ea))::int * (case when p_won then 1 else -1 end));
  perform set_config('adventure.arena', 'on', true);
  if p_won then
    update adventure_saves set rating = rating + d, wins = wins + 1 where user_id = me;
    update adventure_saves set rating = greatest(0, rating - d), losses = losses + 1 where user_id = p_defender;
  else
    update adventure_saves set rating = greatest(0, rating - d), losses = losses + 1 where user_id = me;
    update adventure_saves set rating = rating + d, wins = wins + 1 where user_id = p_defender;
  end if;
  perform set_config('adventure.arena', 'off', true);
  insert into arena_battles (attacker, defender, attacker_won, delta) values (me, p_defender, p_won, d);
  return json_build_object('delta', d, 'today', today_count + 1);
end $$;
grant execute on function public.arena_result(uuid, boolean) to authenticated;
