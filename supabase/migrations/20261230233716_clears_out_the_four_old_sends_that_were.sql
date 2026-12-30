-- A share link only carries a recipient name when the member answered
-- "Add this person to your contacts?" with yes (which also sets contact_id).
-- Rows with a name but no contact are sends the member declined under the old
-- behavior, which left the name on the link and kept it in Videos Sent.
-- Bring them in line with what declining does now: untracked, name cleared.
UPDATE public.share_tokens
   SET tracked = false,
       recipient_name = NULL
 WHERE recipient_name IS NOT NULL
   AND contact_id IS NULL
   AND tracked = true;

UPDATE public.share_bundles
   SET tracked = false,
       recipient_name = NULL
 WHERE recipient_name IS NOT NULL
   AND contact_id IS NULL
   AND tracked = true;