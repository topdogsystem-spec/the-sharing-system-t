// Thin server-function wrappers for the premium promotion.
//
// claimPromotion — claims the 30-day Share Plus grant. The member must have
//   watched every distinct video in the library and the promotion window
//   must be active. Grants the 'premium' role + records the grant (with a
//   3-day grace purge_at).
// getPromotionStatus — returns the current promotion status for the
//   signed-in member (window active, claimed, days left, grace-period state,
//   purged). Also runs lazy revocation of an expired grant and lazy purge of
//   grace-elapsed free-period stats before returning.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  claimPromotionPremium,
  getPromotionStatusForUser,
  revokeExpiredPromotionPremium,
} from "./promotion.server";

export const claimPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return claimPromotionPremium(context.userId);
  });

export const getPromotionStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Lazy revocation of an expired grant, then status (which itself runs the
    // lazy grace-period purge).
    await revokeExpiredPromotionPremium(context.userId);
    return getPromotionStatusForUser(context.userId);
  });
