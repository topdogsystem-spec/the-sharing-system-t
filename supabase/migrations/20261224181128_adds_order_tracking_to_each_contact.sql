-- Order tracking for the member contact manager.
--
-- Each contact can carry the order details a member types in (client number,
-- first/last order dates, how many orders, autoship), plus a dated log of the
-- individual orders they record by hand.

ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS client_id text,
  ADD COLUMN IF NOT EXISTS first_order_date date,
  ADD COLUMN IF NOT EXISTS last_order_date date,
  ADD COLUMN IF NOT EXISTS total_orders integer,
  ADD COLUMN IF NOT EXISTS autoship boolean;

-- One row per order a member records for a contact: the date it was placed and
-- the items ordered, as typed.
CREATE TABLE public.contact_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_date date NOT NULL,
  items text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX contact_orders_contact_idx
  ON public.contact_orders (contact_id, order_date DESC);
CREATE INDEX contact_orders_user_idx
  ON public.contact_orders (user_id, order_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_orders TO authenticated;
GRANT ALL ON public.contact_orders TO service_role;
ALTER TABLE public.contact_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own contact orders"
  ON public.contact_orders FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Members insert own contact orders"
  ON public.contact_orders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members update own contact orders"
  ON public.contact_orders FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Members delete own contact orders"
  ON public.contact_orders FOR DELETE TO authenticated
  USING (auth.uid() = user_id);