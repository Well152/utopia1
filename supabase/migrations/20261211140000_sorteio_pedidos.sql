-- Chance de vitória escolhida pelo owner no Painel Sorteio.
-- O site só grava o pedido; o bot aplica no sorteio e responde em status/resposta.
-- 0 sem chance, 1 normal, 2 dobrada, 3 tripla.

create or replace function public.is_owner(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = 'owner'
  )
$$;
grant execute on function public.is_owner(uuid) to authenticated;

create table if not exists public.sorteio_pedidos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  criado_por uuid not null default auth.uid(),
  autor text,
  user_id text not null,
  nome text,
  chance int not null check (chance between 0 and 3),
  status text not null default 'pendente' check (status in ('pendente', 'feito', 'erro')),
  resposta text,
  feito_em timestamptz
);

create index if not exists sorteio_pedidos_status on public.sorteio_pedidos (status, criado_em);

alter table public.sorteio_pedidos enable row level security;

drop policy if exists "staff ve chance do sorteio" on public.sorteio_pedidos;
create policy "staff ve chance do sorteio" on public.sorteio_pedidos
  for select to authenticated using (public.is_staff(auth.uid()));

drop policy if exists "owner pede chance do sorteio" on public.sorteio_pedidos;
create policy "owner pede chance do sorteio" on public.sorteio_pedidos
  for insert to authenticated
  with check (public.is_owner(auth.uid()) and criado_por = auth.uid() and status = 'pendente');

grant select, insert on public.sorteio_pedidos to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'sorteio_pedidos') then
    alter publication supabase_realtime add table public.sorteio_pedidos;
  end if;
end $$;

select 'ok · sorteio_pedidos' as resultado;
