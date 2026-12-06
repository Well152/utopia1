-- Estrutura completa do banco Utopia. Cole no SQL Editor do Supabase e rode uma vez.

-- ===== Partes que o Lovable criou fora das migrations (reconstruídas a partir do código)
CREATE TYPE public.app_role AS ENUM ('owner', 'admin', 'gm', 'mod', 'vip', 'member');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('owner', 'admin'))
$$;

GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "roles readable by authenticated" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins delete roles" ON public.user_roles FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_roles;

-- O primeiro usuário cadastrado vira "owner" automaticamente (se ainda não houver nenhum).
CREATE OR REPLACE FUNCTION public.grant_owner_by_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'owner') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'owner') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

-- Bucket privado para anexos do chat
INSERT INTO storage.buckets (id, name, public) VALUES ('chat-uploads', 'chat-uploads', false)
ON CONFLICT (id) DO NOTHING;

-- ===== supabase/migrations/20260708125128_b1043520-60d1-4e9e-beae-f803e5557169.sql

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL DEFAULT 'Jogador',
  avatar_url TEXT,
  classe TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles viewable by authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

-- BOSS KILLS
CREATE TABLE public.boss_kills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  boss_key TEXT NOT NULL,
  spawn_time TEXT NOT NULL,
  kill_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(boss_key, spawn_time, kill_date, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.boss_kills TO authenticated;
GRANT ALL ON public.boss_kills TO service_role;
ALTER TABLE public.boss_kills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "kills viewable by authenticated" ON public.boss_kills FOR SELECT TO authenticated USING (true);
CREATE POLICY "users insert own kills" ON public.boss_kills FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users delete own kills" ON public.boss_kills FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_boss_kills_lookup ON public.boss_kills(boss_key, kill_date);

-- Auto profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.boss_kills;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


-- ===== supabase/migrations/20260708125141_7334a9a8-3167-4b25-ba85-3b4958e20178.sql

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;


-- ===== supabase/migrations/20260708131210_0908216e-1cea-421f-9cce-b80bcf2a0c21.sql

CREATE TABLE public.chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read chat" ON public.chat_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can post own messages" ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE INDEX chat_messages_created_at_idx ON public.chat_messages (created_at DESC);
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;


-- ===== supabase/migrations/20260710003229_114aefe2-427a-45d7-88b5-9b0218571e0f.sql
CREATE POLICY "admins delete any kills" ON public.boss_kills FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- ===== supabase/migrations/20260801031101_a8466003-e6d8-4b65-bd0a-376dc3707c99.sql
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

-- ===== supabase/migrations/20260801031622_2d54afe5-971d-4179-8a0e-235b2a49a26b.sql
GRANT SELECT, INSERT, UPDATE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;

-- ===== supabase/migrations/20260802131630_1697c84a-8ca3-4d14-ad5a-ad5f2ef30d92.sql
CREATE TABLE public.custom_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  color text NOT NULL DEFAULT '#f5b942',
  icon text NOT NULL DEFAULT 'shield',
  priority integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_roles TO authenticated;
GRANT ALL ON public.custom_roles TO service_role;
ALTER TABLE public.custom_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "custom roles readable by authenticated" ON public.custom_roles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert custom roles" ON public.custom_roles
  FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins update custom roles" ON public.custom_roles
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins delete custom roles" ON public.custom_roles
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE TRIGGER touch_custom_roles BEFORE UPDATE ON public.custom_roles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.custom_roles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_role_assignments TO authenticated;
GRANT ALL ON public.user_role_assignments TO service_role;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assignments readable by authenticated" ON public.user_role_assignments
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins insert assignments" ON public.user_role_assignments
  FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "admins delete assignments" ON public.user_role_assignments
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS footer_text text,
  ADD COLUMN IF NOT EXISTS show_chat boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_nft boolean NOT NULL DEFAULT true;

-- ===== supabase/migrations/20260804034249_646df42b-cc28-4c38-8ce3-191b00e58a90.sql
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

-- ===== supabase/migrations/20260805024231_45bb2fdc-bb5f-439b-8c7a-d74673650e85.sql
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

-- ===== supabase/migrations/20260806035139_b0ba3050-3d2a-463c-82b6-a0bcbe46acf9.sql
GRANT SELECT, INSERT, UPDATE, DELETE ON public.boss_overrides TO authenticated;
GRANT ALL ON public.boss_overrides TO service_role;

-- ===== supabase/migrations/20260806035232_7191d53a-7e2c-48e8-b03d-a4b8bacc314e.sql
ALTER PUBLICATION supabase_realtime ADD TABLE public.boss_overrides;

REVOKE ALL ON FUNCTION public.grant_owner_by_email() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_owner_by_email() TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;

-- ===== supabase/migrations/20260901031453_fe869238-09bd-4c82-8beb-19dc4b2dc0b8.sql
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS bg_hex text,
  ADD COLUMN IF NOT EXISTS card_hex text,
  ADD COLUMN IF NOT EXISTS border_hex text,
  ADD COLUMN IF NOT EXISTS font_display text NOT NULL DEFAULT 'Cinzel',
  ADD COLUMN IF NOT EXISTS font_body text NOT NULL DEFAULT 'Inter',
  ADD COLUMN IF NOT EXISTS radius_px integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS login_bg_url text,
  ADD COLUMN IF NOT EXISTS login_title text,
  ADD COLUMN IF NOT EXISTS login_subtitle text,
  ADD COLUMN IF NOT EXISTS show_google boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_invocations boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS default_lang text NOT NULL DEFAULT 'pt';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS lang text NOT NULL DEFAULT 'pt',
  ADD COLUMN IF NOT EXISTS bio text;

CREATE TABLE IF NOT EXISTS public.boss_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boss_key text NOT NULL,
  emoji text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (boss_key, emoji, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.boss_reactions TO authenticated;
GRANT ALL ON public.boss_reactions TO service_role;
ALTER TABLE public.boss_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reactions readable by authenticated" ON public.boss_reactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "users insert own reactions" ON public.boss_reactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users delete own reactions" ON public.boss_reactions FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admins delete any reactions" ON public.boss_reactions FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE TABLE IF NOT EXISTS public.boss_invocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boss_key text NOT NULL,
  region text NOT NULL DEFAULT 'SA',
  note text,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.boss_invocations TO authenticated;
GRANT ALL ON public.boss_invocations TO service_role;
ALTER TABLE public.boss_invocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invocations readable by authenticated" ON public.boss_invocations FOR SELECT TO authenticated USING (true);
CREATE POLICY "users insert own invocations" ON public.boss_invocations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users delete own invocations" ON public.boss_invocations FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "admins delete any invocations" ON public.boss_invocations FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  read_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS direct_messages_pair_idx ON public.direct_messages (sender_id, recipient_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "participants read dms" ON public.direct_messages FOR SELECT TO authenticated USING (auth.uid() = sender_id OR auth.uid() = recipient_id);
CREATE POLICY "users send own dms" ON public.direct_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "recipient marks read" ON public.direct_messages FOR UPDATE TO authenticated USING (auth.uid() = recipient_id) WITH CHECK (auth.uid() = recipient_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.boss_reactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.boss_invocations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;

-- ===== supabase/migrations/20260903031545_cc7b89f6-3bb8-4085-9ead-ade3432512b9.sql
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

-- ===== supabase/migrations/20260904014711_083719ed-372e-4c0c-aa06-a5b9910c4fa7.sql
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS attachment_path TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name TEXT,
  ADD COLUMN IF NOT EXISTS attachment_type TEXT,
  ADD COLUMN IF NOT EXISTS attachment_size BIGINT;

ALTER TABLE public.direct_messages
  ADD COLUMN IF NOT EXISTS attachment_path TEXT,
  ADD COLUMN IF NOT EXISTS attachment_name TEXT,
  ADD COLUMN IF NOT EXISTS attachment_type TEXT,
  ADD COLUMN IF NOT EXISTS attachment_size BIGINT;

ALTER TABLE public.chat_messages ALTER COLUMN content DROP NOT NULL;
ALTER TABLE public.direct_messages ALTER COLUMN content DROP NOT NULL;

DROP POLICY IF EXISTS "chat uploads read" ON storage.objects;
CREATE POLICY "chat uploads read" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'chat-uploads');

DROP POLICY IF EXISTS "chat uploads insert" ON storage.objects;
CREATE POLICY "chat uploads insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-uploads' AND owner = auth.uid());

DROP POLICY IF EXISTS "chat uploads owner delete" ON storage.objects;
CREATE POLICY "chat uploads owner delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'chat-uploads' AND owner = auth.uid());

-- ===== supabase/migrations/20260906012834_00258a0e-13b5-464b-9ec6-a8c557b3891a.sql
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

-- ===== supabase/migrations/20260919015816_52747f0e-5390-4b9a-9e8a-7377c8915125.sql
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

-- ===== supabase/migrations/20260919051257_7fc73e77-3f99-461f-80bc-c3fdeaeb27ac.sql
UPDATE public.site_settings
SET accent_hue = 82,
    bg_hex = '#0d0d0d',
    card_hex = '#1a1a1a',
    border_hex = '#34302a',
    font_display = 'Sora',
    font_body = 'Manrope',
    radius_px = 12
WHERE id = true;

-- ===== supabase/migrations/20260919052313_3a659c75-8e01-4520-b0fb-50bffc51fb46.sql
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS theme_preset text NOT NULL DEFAULT 'classic',
  ADD COLUMN IF NOT EXISTS layout_preset text NOT NULL DEFAULT 'command',
  ADD COLUMN IF NOT EXISTS header_style text NOT NULL DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS content_density text NOT NULL DEFAULT 'comfortable',
  ADD COLUMN IF NOT EXISTS card_columns integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS foreground_hex text,
  ADD COLUMN IF NOT EXISTS muted_hex text,
  ADD COLUMN IF NOT EXISTS success_hex text,
  ADD COLUMN IF NOT EXISTS warning_hex text,
  ADD COLUMN IF NOT EXISTS danger_hex text,
  ADD COLUMN IF NOT EXISTS shadow_strength integer NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS effect_strength integer NOT NULL DEFAULT 45,
  ADD COLUMN IF NOT EXISTS icon_pack text NOT NULL DEFAULT 'classic',
  ADD COLUMN IF NOT EXISTS icon_color text,
  ADD COLUMN IF NOT EXISTS icon_size integer NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS icon_stroke numeric NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS icon_overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD CONSTRAINT site_settings_theme_preset_check CHECK (theme_preset IN ('classic','noir','modern','arcane')),
  ADD CONSTRAINT site_settings_layout_preset_check CHECK (layout_preset IN ('command','compact','wide')),
  ADD CONSTRAINT site_settings_header_style_check CHECK (header_style IN ('full','compact','sidebar')),
  ADD CONSTRAINT site_settings_content_density_check CHECK (content_density IN ('compact','comfortable','spacious')),
  ADD CONSTRAINT site_settings_card_columns_check CHECK (card_columns BETWEEN 2 AND 4),
  ADD CONSTRAINT site_settings_shadow_strength_check CHECK (shadow_strength BETWEEN 0 AND 100),
  ADD CONSTRAINT site_settings_effect_strength_check CHECK (effect_strength BETWEEN 0 AND 100),
  ADD CONSTRAINT site_settings_icon_pack_check CHECK (icon_pack IN ('classic','modern','minimal','fantasy')),
  ADD CONSTRAINT site_settings_icon_size_check CHECK (icon_size BETWEEN 14 AND 28),
  ADD CONSTRAINT site_settings_icon_stroke_check CHECK (icon_stroke BETWEEN 1 AND 3);

-- ===== Login lê o visual do site sem estar logado
GRANT SELECT ON public.site_settings TO anon;
CREATE POLICY "settings readable by anon" ON public.site_settings FOR SELECT TO anon USING (true);

-- ===== Gatilho de owner (depois que profiles existe)
CREATE TRIGGER on_auth_user_created_owner
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.grant_owner_by_email();

-- ===== Foto dos bosses
ALTER TABLE public.boss_overrides ADD COLUMN IF NOT EXISTS image_url text;

-- ===== Efeitos visuais e mascote
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS palette text NOT NULL DEFAULT 'grafite',
  ADD COLUMN IF NOT EXISTS show_petals boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS animations_on boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_mascot boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS mascot_name text NOT NULL DEFAULT 'Liss';

-- ===== Login com Discord (liga/desliga no Admin)
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS show_discord boolean NOT NULL DEFAULT false;
-- Aventura: save de cada membro + Arena (batalhas entre membros)
create table if not exists public.adventure_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  power integer not null default 0,
  best integer not null default 1,
  lvl integer not null default 1,
  rating integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.adventure_saves enable row level security;

drop policy if exists "adv saves visiveis" on public.adventure_saves;
create policy "adv saves visiveis" on public.adventure_saves for select to authenticated using (true);
drop policy if exists "adv save proprio insert" on public.adventure_saves;
create policy "adv save proprio insert" on public.adventure_saves for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "adv save proprio update" on public.adventure_saves;
create policy "adv save proprio update" on public.adventure_saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- o próprio usuário não pode mexer na pontuação da arena direto
create or replace function public.adventure_protect_rating() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.rating := 1000; new.wins := 0; new.losses := 0;
  elsif coalesce(current_setting('adventure.arena', true), '') <> 'on' then
    new.rating := old.rating; new.wins := old.wins; new.losses := old.losses;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists adventure_protect_rating on public.adventure_saves;
create trigger adventure_protect_rating before insert or update on public.adventure_saves
for each row execute function public.adventure_protect_rating();

create table if not exists public.arena_battles (
  id uuid primary key default gen_random_uuid(),
  attacker uuid not null references auth.users(id) on delete cascade,
  defender uuid not null references auth.users(id) on delete cascade,
  attacker_won boolean not null,
  delta integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.arena_battles enable row level security;
drop policy if exists "arena visivel" on public.arena_battles;
create policy "arena visivel" on public.arena_battles for select to authenticated using (true);
create index if not exists arena_battles_created on public.arena_battles (created_at desc);

-- registra o resultado (pontuação Elo), com limite de 30 batalhas por dia e 20s entre elas
create or replace function public.arena_result(p_defender uuid, p_won boolean)
returns json language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  ra integer; rd integer; ea float; k integer := 32; d integer; today_count integer; last_at timestamptz;
begin
  if me is null or p_defender = me then raise exception 'batalha inválida'; end if;
  select count(*), max(created_at) into today_count, last_at from arena_battles
    where attacker = me and created_at > now() - interval '1 day';
  if today_count >= 30 then raise exception 'Limite de 30 batalhas por dia'; end if;
  if last_at is not null and last_at > now() - interval '20 seconds' then raise exception 'Espere alguns segundos'; end if;
  select rating into ra from adventure_saves where user_id = me;
  select rating into rd from adventure_saves where user_id = p_defender;
  if ra is null or rd is null then raise exception 'perfil não encontrado'; end if;
  ea := 1.0 / (1 + power(10, (rd - ra) / 400.0));
  d := greatest(1, round(k * ((case when p_won then 1 else 0 end) - ea))::int * (case when p_won then 1 else -1 end));
  perform set_config('adventure.arena', 'on', true);
  if p_won then
    update adventure_saves set rating = rating + d, wins = wins + 1 where user_id = me;
    update adventure_saves set rating = greatest(0, rating - d), losses = losses + 1 where user_id = p_defender;
  else
    update adventure_saves set rating = greatest(0, rating - d), losses = losses + 1 where user_id = me;
    update adventure_saves set rating = rating + d, wins = wins + 1 where user_id = p_defender;
  end if;
  perform set_config('adventure.arena', 'off', true);
  insert into arena_battles (attacker, defender, attacker_won, delta) values (me, p_defender, p_won, d);
  return json_build_object('delta', d, 'today', today_count + 1);
end $$;
grant execute on function public.arena_result(uuid, boolean) to authenticated;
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
