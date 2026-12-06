-- Fusos dos servidores atualizam ao vivo no painel
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='region_settings') then
    alter publication supabase_realtime add table public.region_settings;
  end if;
end $$;
