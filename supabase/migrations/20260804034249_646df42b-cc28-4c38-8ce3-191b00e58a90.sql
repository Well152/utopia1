CREATE TABLE public.boss_overrides (
  boss_key text PRIMARY KEY,
  nome text,
  spawns text[],
  hidden boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.boss_overrides TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.boss_overrides TO authenticated;
GRANT ALL ON public.boss_overrides TO service_role;
ALTER TABLE public.boss_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "boss overrides readable by authenticated" ON public.boss_overrides FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert boss overrides" ON public.boss_overrides FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "admins update boss overrides" ON public.boss_overrides FOR UPDATE TO authenticated USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "admins delete boss overrides" ON public.boss_overrides FOR DELETE TO authenticated USING (is_admin(auth.uid()));
CREATE TRIGGER boss_overrides_touch BEFORE UPDATE ON public.boss_overrides FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.region_settings (
  key text PRIMARY KEY,
  label text NOT NULL,
  utc_offset integer NOT NULL DEFAULT 0,
  flag text NOT NULL DEFAULT '🌐',
  sort integer NOT NULL DEFAULT 100,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.region_settings TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.region_settings TO authenticated;
GRANT ALL ON public.region_settings TO service_role;
ALTER TABLE public.region_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "regions readable by authenticated" ON public.region_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert regions" ON public.region_settings FOR INSERT TO authenticated WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "admins update regions" ON public.region_settings FOR UPDATE TO authenticated USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));
CREATE POLICY "admins delete regions" ON public.region_settings FOR DELETE TO authenticated USING (is_admin(auth.uid()));
CREATE TRIGGER region_settings_touch BEFORE UPDATE ON public.region_settings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.region_settings (key, label, utc_offset, flag, sort) VALUES
  ('SA', 'SA (UTC-3)', -3, '🇧🇷', 10),
  ('NA', 'NA (UTC-4)', -4, '🇺🇸', 20),
  ('EU', 'EU (UTC+2)', 2, '🇪🇺', 30),
  ('ASIA', 'ASIA (UTC+8)', 8, '🇰🇷', 40),
  ('INMENA', 'INMENA (UTC+6)', 6, '🇦🇪', 50);