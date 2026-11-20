-- Add a per-admin chat color preference to profiles (used for admin chat
-- bubble coloring). Nullable so existing rows are unaffected.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS chat_color text;

-- Track when chat messages and support replies were last edited (NULL until
-- the first edit), so the UI can show an "edited" indicator.
ALTER TABLE public.admin_chat_messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

ALTER TABLE public.support_replies
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

-- The profiles table already grants UPDATE TO authenticated and has an
-- owner-update RLS policy, so a user can update their own chat_color. No
-- extra grants or policies are needed.