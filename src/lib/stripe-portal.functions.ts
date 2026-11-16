// Thin server-function wrapper that creates a Stripe Billing Portal session
// for the signed-in member. Protected by requireSupabaseAuth so the caller's
// identity is verified — only the member themselves can open their own
// subscription manager.
//
// The client calls this, gets back a hosted URL, and redirects to it. When the
// member cancels in the Stripe portal, Stripe fires a webhook event that
// revokes the premium role automatically.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createPortalSessionForUser } from "./stripe-portal.server";

export const createPortalSession = createServerFn({ method: "POST" })
  .validator((data) => z.object({ returnUrl: z.string().url() }).parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    return createPortalSessionForUser(context.userId, data.returnUrl);
  });
