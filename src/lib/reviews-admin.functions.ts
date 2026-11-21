// Super-admin-only review moderation. Lets the owner remove any member's
// review from the public "Share Video Experiences" card. The video_reviews
// RLS policies only let a member delete their own row, so this goes through
// the admin client (bypasses RLS) after verifying the caller is a super_admin.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const deleteReviewAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ reviewId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Only the super_admin may remove other members' reviews.
    const { data: isSuper, error } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (error || !isSuper) {
      throw new Error("Forbidden: super admin access required");
    }

    const { error: delError } = await admin
      .from("video_reviews")
      .delete()
      .eq("id", data.reviewId);
    if (delError) throw new Error(delError.message);

    return { ok: true };
  });
