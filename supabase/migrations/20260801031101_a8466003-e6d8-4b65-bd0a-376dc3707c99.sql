CREATE TABLE public.site_settings (
  id boolean NOT NULL PRIMARY KEY DEFAULT true CHECK (id),
  site_name text NOT NULL DEFAULT 'Boss Tracker',
  tagline text NOT NULL DEFAULT 'Painel de spawns semanais',
  accent_hue integer NOT NULL DEFAULT 42,
  announcement text,
  background_url text,
  default_region text NOT NULL DEFAULT 'BR',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "settings readable by authenticated" ON public.site_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert settings" ON public.site_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins update settings" ON public.site_settings
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE TRIGGER site_settings_touch BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.site_settings (id) VALUES (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.site_settings;