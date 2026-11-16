// Thin server-function wrappers for the premium promotion.
//
// claimPromotion — claims the 30-day Share Plus grant. The member must have
//   watched every distinct video in the library and the promotion window
//   must be active. Grants the 'premium' role + records the grant.
// getPromotionStatus — returns the current promotion status for the
//   signed-in member (window active, claimed, days left). Also runs lazy
//   revocation of any expired grant before returning.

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
    // Lazy revocation of any expired grant before reporting status.
    await revokeExpiredPromotionPremium(context.userId);
    return getPromotionStatusForUser(context.userId);
  });
