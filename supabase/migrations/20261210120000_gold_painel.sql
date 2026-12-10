-- Painel Gold: resumo da doação de gold que o bot envia a cada 2 minutos.
-- Só staff (owner, admin, gm, mod) consegue ler. Só o bot (service_role) grava.

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role in ('owner', 'admin', 'gm', 'mod')
  )
$$;
grant execute on function public.is_staff(uuid) to authenticated;

create table if not exists public.gold_painel (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

alter table public.gold_painel enable row level security;
grant select on public.gold_painel to authenticated;
grant all on public.gold_painel to service_role;

drop policy if exists "staff le painel gold" on public.gold_painel;
create policy "staff le painel gold" on public.gold_painel
  for select to authenticated using (public.is_staff(auth.uid()));

do $$
begin
  alter publication supabase_realtime add table public.gold_painel;
exception when duplicate_object then null;
end $$;
