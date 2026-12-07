-- ================= Amigos =================
create table if not exists public.game_friends (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
alter table public.game_friends enable row level security;
drop policy if exists "gf_read" on public.game_friends;
create policy "gf_read" on public.game_friends for select to authenticated using (user_id = auth.uid() or friend_id = auth.uid());

create or replace function public.friend_request(p_to uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or p_to is null or p_to = me then return 'erro'; end if;
  if exists (select 1 from game_friends where user_id = me and friend_id = p_to and status = 'accepted') then return 'ja'; end if;
  if exists (select 1 from game_friends where user_id = p_to and friend_id = me) then
    update game_friends set status = 'accepted' where user_id = p_to and friend_id = me;
    insert into game_friends (user_id, friend_id, status) values (me, p_to, 'accepted')
      on conflict (user_id, friend_id) do update set status = 'accepted';
    return 'aceito';
  end if;
  insert into game_friends (user_id, friend_id) values (me, p_to) on conflict do nothing;
  return 'enviado';
end $$;

create or replace function public.friend_remove(p_other uuid) returns void
language sql security definer set search_path = public as $$
  delete from game_friends where (user_id = auth.uid() and friend_id = p_other) or (user_id = p_other and friend_id = auth.uid());
$$;

-- ================= Mercado =================
create table if not exists public.market_listings (
  id bigserial primary key,
  seller uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item jsonb not null,
  name text not null,
  rarity int not null,
  slot text not null,
  lvl int not null default 1,
  price bigint not null check (price > 0 and price < 1000000000000),
  only_for uuid references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open','sold','cancelled')),
  buyer uuid,
  collected boolean not null default false,
  created_at timestamptz not null default now(),
  sold_at timestamptz
);
create index if not exists market_open_idx on public.market_listings (status, created_at desc);
alter table public.market_listings enable row level security;
drop policy if exists "mk_read" on public.market_listings;
create policy "mk_read" on public.market_listings for select to authenticated
  using ((status = 'open' and (only_for is null or only_for = auth.uid())) or seller = auth.uid() or buyer = auth.uid());

create or replace function public.market_list(p_item jsonb, p_price bigint, p_only uuid default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nid bigint;
begin
  if me is null then raise exception 'login'; end if;
  if (select count(*) from market_listings where seller = me and status = 'open') >= 20 then raise exception 'limite'; end if;
  insert into market_listings (seller, item, name, rarity, slot, lvl, price, only_for)
  values (me, p_item, left(coalesce(p_item->>'name','Item'), 80), coalesce((p_item->>'r')::int, 0), coalesce(p_item->>'slot','weapon'),
          coalesce((p_item->>'lvl')::int, 1), p_price, nullif(p_only, me))
  returning id into nid;
  return nid;
end $$;

create or replace function public.market_buy(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l public.market_listings;
begin
  select * into l from market_listings where id = p_id for update;
  if l.id is null or l.status <> 'open' or l.seller = me or (l.only_for is not null and l.only_for <> me) then return null; end if;
  update market_listings set status = 'sold', buyer = me, sold_at = now() where id = p_id;
  return jsonb_build_object('item', l.item, 'price', l.price);
end $$;

create or replace function public.market_cancel(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l public.market_listings;
begin
  select * into l from market_listings where id = p_id for update;
  if l.id is null or l.status <> 'open' or l.seller <> auth.uid() then return null; end if;
  update market_listings set status = 'cancelled' where id = p_id;
  return l.item;
end $$;

-- o vendedor recebe o ouro (menos 5% de taxa) das vendas ainda não recebidas
create or replace function public.market_collect() returns bigint
language plpgsql security definer set search_path = public as $$
declare total bigint;
begin
  with s as (
    update market_listings set collected = true
    where seller = auth.uid() and status = 'sold' and not collected
    returning price
  ) select coalesce(sum(floor(price * 0.95)), 0)::bigint into total from s;
  return total;
end $$;

grant execute on function public.friend_request(uuid), public.friend_remove(uuid), public.market_list(jsonb, bigint, uuid),
  public.market_buy(bigint), public.market_cancel(bigint), public.market_collect() to authenticated;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='market_listings') then
    alter publication supabase_realtime add table public.market_listings; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='game_friends') then
    alter publication supabase_realtime add table public.game_friends; end if;
end $$;
select 'ok' as status;
