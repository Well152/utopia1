-- Mural de drops raros (estilo MIR4): todos veem quando alguém pega item/pet de raridade alta
create table if not exists public.adventure_feed (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('item','pet')),
  rarity int not null check (rarity between 3 and 7),
  name text not null check (char_length(name) between 1 and 80),
  source text not null default 'drop' check (source in ('drop','bau','cubo','invocacao','loja','chefe')),
  slot text check (slot is null or char_length(slot) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists adventure_feed_created_idx on public.adventure_feed (created_at desc);
alter table public.adventure_feed enable row level security;
drop policy if exists "feed_select" on public.adventure_feed;
create policy "feed_select" on public.adventure_feed for select to authenticated using (true);
drop policy if exists "feed_insert_own" on public.adventure_feed;
create policy "feed_insert_own" on public.adventure_feed for insert to authenticated with check (user_id = auth.uid());

-- anti-spam: no máximo 15 anúncios por minuto por pessoa
create or replace function public.adventure_feed_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.adventure_feed where user_id = new.user_id and created_at > now() - interval '1 minute') >= 15 then
    return null;
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists adventure_feed_limit on public.adventure_feed;
create trigger adventure_feed_limit before insert on public.adventure_feed for each row execute function public.adventure_feed_limit();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='adventure_feed') then
    alter publication supabase_realtime add table public.adventure_feed;
  end if;
end $$;
