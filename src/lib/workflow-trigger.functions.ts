// Thin server-function wrapper for the all-videos-watched workflow trigger.
//
// triggerAllVideosWatched — fires the workflow event when a signed-in member
//   has watched every distinct video in the library. Idempotent (fires once
//   per member). Called from the home page the moment the member's watched set
//   covers the whole library.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fireAllVideosWatchedWorkflow } from "./workflow-trigger.server";

export const triggerAllVideosWatched = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return fireAllVideosWatchedWorkflow(context.userId);
  });
