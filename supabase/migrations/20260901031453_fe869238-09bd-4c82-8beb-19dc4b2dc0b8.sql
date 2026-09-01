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