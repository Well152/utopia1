CREATE TABLE public.custom_bosses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boss_key text NOT NULL UNIQUE,
  nome text NOT NULL,
  mundo text NOT NULL,
  camada text NOT NULL DEFAULT 'Camada 1',
  level text NOT NULL DEFAULT '-',
  local text NOT NULL,
  spawns text[] NOT NULL DEFAULT '{}',
  spawns_by_region jsonb NOT NULL DEFAULT '{}'::jsonb,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_bosses TO authenticated;
GRANT ALL ON public.custom_bosses TO service_role;

ALTER TABLE public.custom_bosses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "custom bosses readable by authenticated"
  ON public.custom_bosses FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert custom bosses"
  ON public.custom_bosses FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins update custom bosses"
  ON public.custom_bosses FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins delete custom bosses"
  ON public.custom_bosses FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE TRIGGER custom_bosses_touch
  BEFORE UPDATE ON public.custom_bosses
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER PUBLICATION supabase_realtime ADD TABLE public.custom_bosses;