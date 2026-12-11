-- Pedidos de alteração do cadastro feitos pelo site (owner e admin).
-- O site só grava o pedido; o bot aplica na planilha e responde em status/resposta.

create or replace function public.is_owner_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role in ('owner', 'admin')
  )
$$;
grant execute on function public.is_owner_admin(uuid) to authenticated;

create table if not exists public.cadastro_pedidos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  criado_por uuid not null default auth.uid(),
  autor text,
  acao text not null check (acao in ('ativar', 'desativar', 'editar')),
  conta text not null,
  linha int,
  dados jsonb not null default '{}'::jsonb,
  status text not null default 'pendente' check (status in ('pendente', 'feito', 'erro')),
  resposta text,
  feito_em timestamptz
);

create index if not exists cadastro_pedidos_status on public.cadastro_pedidos (status, criado_em);

alter table public.cadastro_pedidos enable row level security;

drop policy if exists "staff ve pedidos de cadastro" on public.cadastro_pedidos;
create policy "staff ve pedidos de cadastro" on public.cadastro_pedidos
  for select to authenticated using (public.is_staff(auth.uid()));

drop policy if exists "owner admin pedem cadastro" on public.cadastro_pedidos;
create policy "owner admin pedem cadastro" on public.cadastro_pedidos
  for insert to authenticated
  with check (public.is_owner_admin(auth.uid()) and criado_por = auth.uid() and status = 'pendente');

grant select, insert on public.cadastro_pedidos to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'cadastro_pedidos') then
    alter publication supabase_realtime add table public.cadastro_pedidos;
  end if;
end $$;

select 'ok · cadastro_pedidos' as resultado;
