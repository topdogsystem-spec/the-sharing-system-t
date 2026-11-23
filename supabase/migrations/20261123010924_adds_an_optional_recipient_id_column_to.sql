-- Adds an optional recipient_id to admin_chat_messages so an admin can
-- start a private 1-on-1 thread with another admin. recipient_id IS NULL
-- means the message goes to the shared "All admins" room (existing
-- behavior). A non-null recipient_id means a private DM between
-- author_id and recipient_id.

ALTER TABLE public.admin_chat_messages
  ADD COLUMN IF NOT EXISTS recipient_id uuid references auth.users(id) on delete cascade;

-- Index to quickly load a single thread (shared room or a 1-on-1 pair).
CREATE INDEX IF NOT EXISTS admin_chat_messages_recipient_idx
  ON public.admin_chat_messages (recipient_id, created_at);

-- Replace the existing broad "Admins manage admin chat" policy with one
-- that still lets every admin read/write the shared room (recipient_id IS
-- NULL) but restricts private DMs to the two participants only.
DROP POLICY IF EXISTS "Admins manage admin chat" ON public.admin_chat_messages;

CREATE POLICY "Admins manage admin chat"
  ON public.admin_chat_messages
  FOR ALL TO authenticated
  USING (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
    and (
      recipient_id is null
      or author_id = auth.uid()
      or recipient_id = auth.uid()
    )
  )
  WITH CHECK (
    exists (
      select 1 from public.user_roles
      where user_roles.user_id = auth.uid()
      and user_roles.role = 'admin'
    )
    and (
      recipient_id is null
      or author_id = auth.uid()
      or recipient_id = auth.uid()
    )
  );