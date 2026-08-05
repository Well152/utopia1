CREATE TABLE public.mir4_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nick text NOT NULL,
  nick_lower text NOT NULL,
  server text,
  clan text,
  class_name text,
  power bigint NOT NULL DEFAULT 0,
  rank integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mir4_snapshots_nick_idx ON public.mir4_snapshots (nick_lower, created_at DESC);

GRANT SELECT, INSERT ON public.mir4_snapshots TO authenticated;
GRANT ALL ON public.mir4_snapshots TO service_role;

ALTER TABLE public.mir4_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "snapshots readable by authenticated"
  ON public.mir4_snapshots FOR SELECT TO authenticated USING (true);

CREATE POLICY "snapshots insert by authenticated"
  ON public.mir4_snapshots FOR INSERT TO authenticated WITH CHECK (true);

ALTER TABLE public.boss_overrides
  ADD COLUMN IF NOT EXISTS spawns_by_region jsonb NOT NULL DEFAULT '{}'::jsonb;