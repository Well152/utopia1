-- Aparência dos painéis da staff (cor, logo e banner de cada painel).
-- Staff (owner, admin, gm, mod) lê e grava. Usa a função is_staff criada no Painel Gold.
create table if not exists public.painel_config (
  id text primary key,
  config jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);

alter table public.painel_config enable row level security;

drop policy if exists "staff le painel_config" on public.painel_config;
create policy "staff le painel_config" on public.painel_config
  for select to authenticated using (public.is_staff(auth.uid()));

drop policy if exists "staff cria painel_config" on public.painel_config;
create policy "staff cria painel_config" on public.painel_config
  for insert to authenticated with check (public.is_staff(auth.uid()));

drop policy if exists "staff muda painel_config" on public.painel_config;
create policy "staff muda painel_config" on public.painel_config
  for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()));

grant select, insert, update on public.painel_config to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'painel_config') then
    alter publication supabase_realtime add table public.painel_config;
  end if;
end $$;

select 'ok · painel_config' as resultado;
