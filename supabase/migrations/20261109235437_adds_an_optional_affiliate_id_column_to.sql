-- Add an optional Life's Abundance affiliate (realname) ID to each rep's profile.
-- Used to build credit-bearing Buy Now links on the public video pages.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS affiliate_id text;

-- The existing per-user RLS policies on profiles already cover SELECT/INSERT/UPDATE/DELETE
-- for authenticated owners, so no new policy or grant is needed for this column.