-- Add a grace-period purge timestamp to promotion grants. After the 30-day
-- free Share Plus period expires, the member gets a 3-day grace window to
-- upgrade before their free-period share stats are purged. purge_at =
-- expires_at + 3 days. If the member upgrades (active subscription) before
-- purge_at, the grant row is cleared (no purge) and stats are retained.
ALTER TABLE public.premium_promotion_grants
  ADD COLUMN IF NOT EXISTS purge_at timestamptz;

-- Backfill purge_at for any existing grants (expires_at + 3 days).
UPDATE public.premium_promotion_grants
SET purge_at = expires_at + interval '3 days'
WHERE purge_at IS NULL;

-- Track whether the free-period stats have been purged, so we don't re-purge.
ALTER TABLE public.premium_promotion_grants
  ADD COLUMN IF NOT EXISTS purged_at timestamptz;