-- Painel de consumo (só admin): o que ocupa espaço, limpeza e ajustes de tráfego.
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase. Rodar de novo não estraga nada.

/* Impressão digital da foto: o site só baixa a foto de novo quando ela muda. */
alter table public.profiles add column if not exists avatar_hash text generated always as (md5(avatar_url)) stored;

/* ------------------------------ ajustes ------------------------------ */
create table if not exists public.consumo_config (
  id boolean primary key default true check (id),
  online_min int not null default 3 check (online_min between 1 and 30),
  painel_min int not null default 10 check (painel_min between 3 and 60),
  updated_at timestamptz not null default now()
);
insert into public.consumo_config (id) values (true) on conflict do nothing;
alter table public.consumo_config enable row level security;
revoke all on public.consumo_config from anon, authenticated;
grant select on public.consumo_config to authenticated;
drop policy if exists "consumo_config_ler" on public.consumo_config;
create policy "consumo_config_ler" on public.consumo_config for select to authenticated using (true);

create or replace function public.consumo_salvar(p_online int, p_painel int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_admin(auth.uid()), false) then raise exception 'sem_permissao'; end if;
  update consumo_config set online_min = p_online, painel_min = p_painel, updated_at = now() where id;
end $$;

/* ------------------------------ consumo ------------------------------ */
create or replace function public.consumo_ver() returns json
language plpgsql security definer set search_path = public as $$
declare leituras json := '[]';
begin
  if not coalesce(is_admin(auth.uid()), false) then raise exception 'sem_permissao'; end if;
  -- quantas vezes o site leu cada tabela (nem todo banco tem esta estatística)
  begin
    execute $q$
      select coalesce(json_agg(t), '[]') from (
        select substring(query from 'FROM "public"\."([a-z0-9_]+)"') as name, sum(calls)::bigint as calls
        from extensions.pg_stat_statements
        where query like 'WITH pgrst_source AS ( SELECT%'
        group by 1 having substring(query from 'FROM "public"\."([a-z0-9_]+)"') is not null
        order by 2 desc limit 8) t $q$ into leituras;
  exception when others then leituras := '[]';
  end;
  return json_build_object(
    'db_bytes', pg_database_size(current_database()),
    'tabelas', (select coalesce(json_agg(t), '[]') from (
      select c.relname as name, pg_total_relation_size(c.oid) as bytes, greatest(c.reltuples, 0)::bigint as rows
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' order by 2 desc limit 10) t),
    'leituras', leituras,
    'visual', (select json_build_object(
      'background_url', coalesce(octet_length(background_url), 0),
      'logo_url', coalesce(octet_length(logo_url), 0),
      'login_bg_url', coalesce(octet_length(login_bg_url), 0)) from site_settings limit 1),
    'fotos_bytes', (select coalesce(sum(octet_length(avatar_url)), 0) from profiles),
    'fotos', (select coalesce(json_agg(t), '[]') from (
      select id, nome, octet_length(avatar_url) as bytes, avatar_url like 'data:image/gif%' as gif
      from profiles where octet_length(avatar_url) > 2000 order by 3 desc limit 8) t),
    'config', (select json_build_object('online_min', online_min, 'painel_min', painel_min) from consumo_config)
  );
end $$;

/* ------------------------------ limpeza ------------------------------
   p_apagar = false só conta. As mensagens privadas não entram aqui de propósito. */
create or replace function public.consumo_limpar(p_tipo text, p_dias int, p_apagar boolean default false) returns bigint
language plpgsql security definer set search_path = public as $$
declare n bigint; tab text; filtro text; corte timestamptz;
begin
  if not coalesce(is_admin(auth.uid()), false) then raise exception 'sem_permissao'; end if;
  if p_dias is null or p_dias < 7 or p_dias > 3650 then raise exception 'dias_invalidos'; end if;
  corte := now() - make_interval(days => p_dias);
  case p_tipo
    when 'feed' then tab := 'adventure_feed'; filtro := 'created_at < $1';
    when 'arena' then tab := 'arena_battles'; filtro := 'created_at < $1';
    when 'convites' then tab := 'arena_invites'; filtro := 'created_at < $1';
    when 'chat' then tab := 'chat_messages'; filtro := 'created_at < $1';
    when 'neutropia' then tab := 'neutropia_messages'; filtro := 'created_at < $1';
    when 'marcacoes' then tab := 'boss_kills'; filtro := 'created_at < $1';
    else raise exception 'tipo_invalido';
  end case;
  if coalesce(p_apagar, false) then
    execute format('delete from public.%I where %s', tab, filtro) using corte;
    get diagnostics n = row_count;
  else
    execute format('select count(*) from public.%I where %s', tab, filtro) into n using corte;
  end if;
  return n;
end $$;

create or replace function public.consumo_tirar_foto(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(is_admin(auth.uid()), false) then raise exception 'sem_permissao'; end if;
  update profiles set avatar_url = null where id = p_user and avatar_url is not null;
  return found;
end $$;

revoke all on function public.consumo_salvar(int, int), public.consumo_ver(), public.consumo_limpar(text, int, boolean), public.consumo_tirar_foto(uuid) from public, anon;
grant execute on function public.consumo_salvar(int, int), public.consumo_ver(), public.consumo_limpar(text, int, boolean), public.consumo_tirar_foto(uuid) to authenticated;
notify pgrst, 'reload schema';
select 'ok' as resultado;
