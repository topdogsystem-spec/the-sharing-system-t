ALTER TABLE public.food_products
  ADD COLUMN IF NOT EXISTS bag_price_retail numeric DEFAULT 0;

-- Backfill retail bag price from the existing retail_price column so existing
-- rows have a sensible retail value until the admin updates them.
UPDATE public.food_products
SET bag_price_retail = retail_price
WHERE bag_price_retail = 0 AND retail_price > 0;