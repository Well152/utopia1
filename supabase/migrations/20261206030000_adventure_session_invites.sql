-- Save com "uma sessão por vez" (evita que duas abas/aparelhos apaguem o progresso uma da outra)
alter table public.adventure_saves add column if not exists session_id text;
alter table public.adventure_saves add column if not exists rev bigint not null default 0;

-- assume o jogo neste aparelho e devolve o save mais recente
create or replace function public.adventure_claim(p_sid text)
returns json language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r adventure_saves;
begin
  if me is null then raise exception 'sem login'; end if;
  update adventure_saves set session_id = p_sid where user_id = me returning * into r;
  if r.user_id is null then return null; end if;
  return json_build_object('data', r.data, 'rev', r.rev);
end $$;

-- grava o save; recusa se outra sessão assumiu o jogo
create or replace function public.adventure_save(p_sid text, p_data jsonb, p_power int, p_best int, p_lvl int)
returns json language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cur adventure_saves;
begin
  if me is null then raise exception 'sem login'; end if;
  select * into cur from adventure_saves where user_id = me for update;
  if cur.user_id is null then
    insert into adventure_saves (user_id, data, power, best, lvl, session_id, rev) values (me, p_data, p_power, p_best, p_lvl, p_sid, 1);
    return json_build_object('ok', true, 'rev', 1);
  end if;
  if cur.session_id is not null and cur.session_id <> p_sid then
    return json_build_object('ok', false, 'taken', true);
  end if;
  update adventure_saves set data = p_data, power = p_power, best = p_best, lvl = p_lvl, session_id = p_sid, rev = cur.rev + 1 where user_id = me;
  return json_build_object('ok', true, 'rev', cur.rev + 1);
end $$;
grant execute on function public.adventure_claim(text) to authenticated;
grant execute on function public.adventure_save(text, jsonb, int, int, int) to authenticated;

-- Convites para batalhar na Arena
create table if not exists public.arena_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
alter table public.arena_invites enable row level security;
drop policy if exists "convite ver" on public.arena_invites;
create policy "convite ver" on public.arena_invites for select to authenticated using (auth.uid() in (from_user, to_user));
drop policy if exists "convite criar" on public.arena_invites;
create policy "convite criar" on public.arena_invites for insert to authenticated with check (auth.uid() = from_user and from_user <> to_user);
drop policy if exists "convite responder" on public.arena_invites;
create policy "convite responder" on public.arena_invites for update to authenticated using (auth.uid() in (from_user, to_user));

do $$ begin
  begin alter publication supabase_realtime add table public.arena_invites; exception when others then null; end;
  begin alter publication supabase_realtime add table public.arena_battles; exception when others then null; end;
end $$;
select 'ok' as resultado;
