-- Heroína especial (Rubi): concessões vindas do apoio (LivePix), da Sala Secreta do GM ou de presente do dono.
create table if not exists public.hero_grants (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  hero text not null,
  source text not null,              -- apoio | sala_secreta | presente
  ref text unique,                   -- evita conceder duas vezes a mesma doação/sorteio
  amount int,                        -- centavos (apoio)
  extras jsonb not null default '{}'::jsonb,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists hero_grants_user on public.hero_grants(user_id);
alter table public.hero_grants enable row level security;
drop policy if exists "hero_grants_own" on public.hero_grants;
create policy "hero_grants_own" on public.hero_grants for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from user_roles where user_id = auth.uid() and role::text in ('owner','gm')));

-- código pessoal para colocar na mensagem do LivePix
create table if not exists public.support_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.support_codes enable row level security;
drop policy if exists "support_codes_own" on public.support_codes;
create policy "support_codes_own" on public.support_codes for select to authenticated using (user_id = auth.uid());

-- configuração (privada: só pelas funções abaixo)
create table if not exists public.support_config (
  id int primary key default 1 check (id = 1),
  hook_key text not null default replace(gen_random_uuid()::text, '-', ''),
  min_cents int not null default 1000,
  livepix_user text not null default ''
);
insert into public.support_config (id) values (1) on conflict (id) do nothing;
alter table public.support_config enable row level security;
revoke all on public.support_config from anon, authenticated;

create or replace function public.support_my_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text; me uuid := auth.uid();
begin
  if me is null then raise exception 'login'; end if;
  select code into c from support_codes where user_id = me;
  if c is not null then return c; end if;
  loop
    c := 'UTP-' || upper(substr(translate(md5(random()::text || clock_timestamp()::text), '01', ''), 1, 5));
    exit when length(c) = 9 and not exists (select 1 from support_codes where code = c);
  end loop;
  insert into support_codes (user_id, code) values (me, c);
  return c;
end $$;
grant execute on function public.support_my_code() to authenticated;

create or replace function public.support_public_info() returns json
language sql security definer set search_path = public as $$
  select json_build_object('min_cents', min_cents, 'livepix_user', livepix_user) from support_config where id = 1;
$$;
grant execute on function public.support_public_info() to anon, authenticated;

-- só o dono vê a chave (para colocar no Cloudflare) e muda valor mínimo / usuário do LivePix
create or replace function public.support_admin() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text = 'owner') then raise exception 'sem_permissao'; end if;
  return (select json_build_object('hook_key', hook_key, 'min_cents', min_cents, 'livepix_user', livepix_user) from support_config where id = 1);
end $$;
grant execute on function public.support_admin() to authenticated;

create or replace function public.support_set_config(p_min_cents int, p_livepix_user text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text = 'owner') then raise exception 'sem_permissao'; end if;
  update support_config set min_cents = greatest(100, p_min_cents), livepix_user = coalesce(trim(p_livepix_user), '') where id = 1;
end $$;
grant execute on function public.support_set_config(int, text) to authenticated;

-- chamada pelo servidor do site depois de confirmar a doação na API do LivePix
create or replace function public.support_grant(p_key text, p_ref text, p_code text, p_amount int, p_username text, p_message text)
returns text language plpgsql security definer set search_path = public as $$
declare cfg support_config; uid uuid;
begin
  select * into cfg from support_config where id = 1;
  if p_key is null or p_key <> cfg.hook_key then raise exception 'chave_invalida'; end if;
  select user_id into uid from support_codes where code = upper(p_code);
  if uid is null then return 'codigo_nao_encontrado'; end if;
  if p_amount < cfg.min_cents then return 'valor_abaixo_do_minimo'; end if;
  insert into hero_grants (user_id, hero, source, ref, amount, extras, note)
  values (uid, 'rubi', 'apoio', p_ref, p_amount,
    jsonb_build_object('tickets', 20, 'protect', 10, 'bag', 1, 'skin', 'rubi-apoiadora'),
    left(coalesce(p_username, '') || ': ' || coalesce(p_message, ''), 300))
  on conflict (ref) do nothing;
  return 'ok';
end $$;
grant execute on function public.support_grant(text, text, text, int, text, text) to anon, authenticated;

-- presente do dono
create or replace function public.hero_gift(p_user uuid, p_hero text default 'rubi') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text = 'owner') then raise exception 'sem_permissao'; end if;
  insert into hero_grants (user_id, hero, source, ref, note)
  values (p_user, p_hero, 'presente', 'gift:' || p_hero || ':' || p_user::text, 'presente do dono')
  on conflict (ref) do nothing;
end $$;
grant execute on function public.hero_gift(uuid, text) to authenticated;

-- Sala Secreta: chefes 21, 22, 23 (um por mapa). Só o GM/dono abre.
insert into public.explore_boss (id, hp, max_hp, base_hp, alive, spawn_at) values
  (21, 40000000, 40000000, 40000000, false, 'infinity'),
  (22, 300000000, 300000000, 300000000, false, 'infinity'),
  (23, 2500000000, 2500000000, 2500000000, false, 'infinity')
on conflict (id) do nothing;

create or replace function public.gm_secret_open(p_map int) returns public.explore_boss
language plpgsql security definer set search_path = public as $$
declare b public.explore_boss;
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text in ('owner','gm')) then raise exception 'sem_permissao'; end if;
  update explore_boss set alive = true, kill_no = kill_no + 1, killed_at = null,
    max_hp = (base_hp * power(1.2, lvl - 1))::bigint, hp = (base_hp * power(1.2, lvl - 1))::bigint
  where id = 20 + p_map and not alive returning * into b;
  if b.id is null then select * into b from explore_boss where id = 20 + p_map; end if;
  return b;
end $$;
grant execute on function public.gm_secret_open(int) to authenticated;

-- cada um que bateu no chefe da sala secreta tem 1 sorteio por abate: 5% de ganhar a Caixa da Rubi
create table if not exists public.secret_rolls (
  map int not null, kill_no int not null, user_id uuid not null, won boolean not null, created_at timestamptz not null default now(),
  primary key (map, kill_no, user_id)
);
alter table public.secret_rolls enable row level security;
drop policy if exists "secret_rolls_own" on public.secret_rolls;
create policy "secret_rolls_own" on public.secret_rolls for select to authenticated using (user_id = auth.uid());

create or replace function public.secret_box_roll(p_map int, p_kill int) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b public.explore_boss; w boolean; prev boolean;
begin
  if me is null then raise exception 'login'; end if;
  if p_map < 21 or p_map > 23 then return false; end if;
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

select id, alive, max_hp from public.explore_boss where id > 20 order by id;
