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