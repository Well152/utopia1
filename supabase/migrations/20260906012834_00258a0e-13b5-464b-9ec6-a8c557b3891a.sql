ALTER TABLE public.mir4_snapshots
  ADD COLUMN IF NOT EXISTS char_index integer,
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS world_id integer,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'search';

CREATE INDEX IF NOT EXISTS mir4_snapshots_nick_lower_idx ON public.mir4_snapshots (nick_lower, created_at DESC);
CREATE INDEX IF NOT EXISTS mir4_snapshots_server_idx ON public.mir4_snapshots (server, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mir4_name_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  old_name text NOT NULL,
  old_name_lower text NOT NULL,
  new_name text NOT NULL,
  new_name_lower text NOT NULL,
  char_index integer,
  server text,
  region text,
  clan text,
  power bigint NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  evidence text,
  detected_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS mir4_name_links_pair_idx
  ON public.mir4_name_links (old_name_lower, new_name_lower);
CREATE INDEX IF NOT EXISTS mir4_name_links_new_idx ON public.mir4_name_links (new_name_lower);
CREATE INDEX IF NOT EXISTS mir4_name_links_old_idx ON public.mir4_name_links (old_name_lower);

GRANT SELECT ON public.mir4_name_links TO authenticated;
GRANT ALL ON public.mir4_name_links TO service_role;

ALTER TABLE public.mir4_name_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "name links readable by authenticated"
  ON public.mir4_name_links FOR SELECT TO authenticated USING (true);

CREATE POLICY "admins delete name links"
  ON public.mir4_name_links FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));