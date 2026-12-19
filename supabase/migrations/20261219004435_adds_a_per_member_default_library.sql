ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS default_library_category text;

COMMENT ON COLUMN public.profiles.default_library_category IS
  'Member-chosen category the video library opens on. NULL = no default (first category).';