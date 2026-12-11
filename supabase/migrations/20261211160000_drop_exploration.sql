-- A Exploração saiu do site. Estas tabelas e o tempo real delas
-- eram o tráfego (egress) do chefe mundial, dos times e da sala secreta.

do $$
declare r record;
begin
  for r in
    select p.proname, pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'explore_boss_state', 'explore_boss_hit', 'explore_boss_rank',
        'explore_team_create', 'explore_team_join', 'explore_team_leave',
        'gm_boss_summon', 'gm_secret_open', 'secret_box_roll'
      )
  loop
    execute format('drop function if exists public.%I(%s)', r.proname, r.args);
  end loop;

  for r in
    select tablename
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename in (
        'explore_boss', 'explore_boss_dmg', 'explore_teams',
        'explore_team_members', 'secret_rolls'
      )
  loop
    execute format('alter publication supabase_realtime drop table public.%I', r.tablename);
  end loop;
end $$;

drop table if exists public.explore_boss_dmg;
drop table if exists public.explore_team_members;
drop table if exists public.explore_teams;
drop table if exists public.secret_rolls;
drop table if exists public.explore_boss cascade;

update public.adventure_saves
set data = data - 'explore'
where data ? 'explore';

delete from public.adventure_feed
where source in ('exploracao', 'mundial');
