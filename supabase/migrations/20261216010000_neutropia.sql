-- Neutropia: canais de texto e de voz da guilda (estilo Discord).
create table if not exists public.neutropia_channels (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('text', 'voice')),
  topic text,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.neutropia_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.neutropia_channels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists neutropia_messages_channel_idx on public.neutropia_messages (channel_id, created_at desc);

alter table public.neutropia_channels enable row level security;
alter table public.neutropia_messages enable row level security;

-- canais: todo membro logado vê; só admin/owner cria, edita e apaga
create policy "neutropia canais leitura" on public.neutropia_channels for select to authenticated using (true);
create policy "neutropia canais admin cria" on public.neutropia_channels for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "neutropia canais admin edita" on public.neutropia_channels for update to authenticated using (public.is_admin(auth.uid()));
create policy "neutropia canais admin apaga" on public.neutropia_channels for delete to authenticated using (public.is_admin(auth.uid()));

-- mensagens: membro logado lê; só envia em seu próprio nome; apaga a própria (admin apaga qualquer uma)
create policy "neutropia msgs leitura" on public.neutropia_messages for select to authenticated using (true);
create policy "neutropia msgs envia" on public.neutropia_messages for insert to authenticated with check (user_id = auth.uid());
create policy "neutropia msgs apaga" on public.neutropia_messages for delete to authenticated using (user_id = auth.uid() or public.is_admin(auth.uid()));

-- tempo real (mensagens novas e lista de canais)
alter publication supabase_realtime add table public.neutropia_channels;
alter publication supabase_realtime add table public.neutropia_messages;

-- canais iniciais
insert into public.neutropia_channels (name, kind, topic, position) values
  ('geral', 'text', 'Conversa da guilda', 0),
  ('avisos', 'text', 'Recados da staff', 1),
  ('bosses', 'text', 'Marcar boss e combinar horário', 2),
  ('Call Geral', 'voice', null, 100),
  ('Call PvP', 'voice', null, 101);
