-- Apoio LivePix sem segredos no Cloudflare: o banco guarda as credenciais (só o dono grava, ninguém lê)
-- e confere cada doação direto na API do LivePix.
create extension if not exists http with schema extensions;

alter table public.support_config add column if not exists lp_client_id text not null default '';
alter table public.support_config add column if not exists lp_client_secret text not null default '';

create or replace function public.support_set_creds(p_client_id text, p_client_secret text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text = 'owner') then raise exception 'sem_permissao'; end if;
  update support_config set lp_client_id = trim(coalesce(p_client_id, '')),
    lp_client_secret = case when coalesce(trim(p_client_secret), '') = '' then lp_client_secret else trim(p_client_secret) end
  where id = 1;
end $$;
grant execute on function public.support_set_creds(text, text) to authenticated;

-- pega um token no LivePix (client_credentials)
create or replace function public.livepix_token() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare c support_config; r extensions.http_response; tok text;
begin
  select * into c from support_config where id = 1;
  if c.lp_client_id = '' or c.lp_client_secret = '' then return null; end if;
  select * into r from extensions.http_post(
    'https://oauth.livepix.gg/oauth2/token',
    'grant_type=client_credentials&client_id=' || extensions.urlencode(c.lp_client_id)
      || '&client_secret=' || extensions.urlencode(c.lp_client_secret) || '&scope=' || extensions.urlencode('messages:read'),
    'application/x-www-form-urlencoded');
  if r.status <> 200 then return null; end if;
  tok := (r.content::json)->>'access_token';
  return tok;
end $$;
revoke all on function public.livepix_token() from public, anon, authenticated;

-- chamada pelo webhook: confere a mensagem no LivePix e libera o pacote
create or replace function public.support_process(p_message_id text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare tok text; r extensions.http_response; d json; msg text; code text; amt int; cfg support_config;
begin
  if p_message_id is null or p_message_id !~ '^[A-Za-z0-9_-]{6,64}$' then return 'id_invalido'; end if;
  if exists (select 1 from hero_grants where ref = 'livepix:' || p_message_id) then return 'ja_liberado'; end if;
  tok := livepix_token();
  if tok is null then return 'erro_token'; end if;
  select * into r from extensions.http((
    'GET', 'https://api.livepix.gg/v2/messages/' || p_message_id,
    array[extensions.http_header('Authorization', 'Bearer ' || tok)], null, null)::extensions.http_request);
  if r.status = 404 then return 'mensagem_nao_existe'; end if;
  if r.status <> 200 then return 'erro_livepix_' || r.status; end if;
  d := (r.content::json)->'data';
  msg := coalesce(d->>'message', '');
  amt := coalesce((d->>'amount')::numeric, 0)::int;
  code := substring(upper(msg) from 'UTP[- ]?([A-Z0-9]{5})');
  if code is null then return 'sem_codigo'; end if;
  select * into cfg from support_config where id = 1;
  return support_grant(cfg.hook_key, 'livepix:' || (d->>'id'), 'UTP-' || code, amt, d->>'username', msg);
end $$;
grant execute on function public.support_process(text) to anon, authenticated;

-- diagnóstico (não mostra nenhum segredo)
create or replace function public.support_check() returns json
language plpgsql security definer set search_path = public, extensions as $$
declare c support_config; tok text;
begin
  select * into c from support_config where id = 1;
  if c.lp_client_id <> '' and c.lp_client_secret <> '' then tok := livepix_token(); end if;
  return json_build_object(
    'usuario_livepix', c.livepix_user <> '',
    'credenciais', c.lp_client_id <> '' and c.lp_client_secret <> '',
    'livepix_aceitou', tok is not null,
    'valor_minimo', c.min_cents);
end $$;
grant execute on function public.support_check() to anon, authenticated;

select public.support_check();

-- o endereço do LivePix diferencia maiúsculas: guarda sempre em minúsculas
update public.support_config set livepix_user = lower(livepix_user) where id = 1;
create or replace function public.support_set_config(p_min_cents int, p_livepix_user text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from user_roles where user_id = auth.uid() and role::text = 'owner') then raise exception 'sem_permissao'; end if;
  update support_config set min_cents = greatest(100, p_min_cents), livepix_user = lower(coalesce(trim(p_livepix_user), '')) where id = 1;
end $$;
