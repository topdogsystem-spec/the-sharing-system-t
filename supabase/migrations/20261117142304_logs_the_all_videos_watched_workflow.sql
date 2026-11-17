-- Records that the all-videos-watched workflow event has fired for a member,
-- so the trigger is idempotent (fires once per member). Keyed by user_id +
-- trigger_type.
CREATE TABLE public.workflow_triggers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  trigger_type text NOT NULL,
  fired_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, trigger_type)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workflow_triggers TO authenticated;
GRANT ALL ON public.workflow_triggers TO service_role;

ALTER TABLE public.workflow_triggers ENABLE ROW LEVEL SECURITY;

-- Owners can read their own trigger log
CREATE POLICY "Users read own workflow triggers"
  ON public.workflow_triggers FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Owners can insert their own trigger log
CREATE POLICY "Users insert own workflow triggers"
  ON public.workflow_triggers FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Owners can delete their own trigger log
CREATE POLICY "Users delete own workflow triggers"
  ON public.workflow_triggers FOR DELETE TO authenticated
  USING (auth.uid() = user_id);