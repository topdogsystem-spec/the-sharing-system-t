-- Notes to Member become an append-only thread: an admin can send as many
-- notes as they like on a submission, and the member sees every one of them
-- in order. Drop the one-note-per-admin-per-submission constraint so each
-- send inserts a new row instead of overwriting the previous note.
DO $$
DECLARE
  con_name text;
BEGIN
  FOR con_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'video_submission_member_notes'
      AND con.contype = 'u'
      AND (
        SELECT array_agg(att.attname::text ORDER BY att.attname::text)
        FROM unnest(con.conkey) AS k(attnum)
        JOIN pg_attribute att
          ON att.attrelid = con.conrelid AND att.attnum = k.attnum
      ) = ARRAY['admin_user_id', 'submission_id']
  LOOP
    EXECUTE format(
      'ALTER TABLE public.video_submission_member_notes DROP CONSTRAINT %I',
      con_name
    );
  END LOOP;
END $$;

-- A submission can now hold many notes, so keep listing them fast.
CREATE INDEX IF NOT EXISTS video_submission_member_notes_submission_created_idx
  ON public.video_submission_member_notes (submission_id, created_at);