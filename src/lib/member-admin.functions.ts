// Server functions for removing members. Thin wrappers only — all real work
// lives in member-admin.server.ts. Removal is super-admin gated.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertNotSuperAdmin,
  deleteMemberAccount,
  listDeactivatedUserIds,
  requireAdmin,
  requireSuperAdmin,
  setMemberDeactivated,
} from "@/lib/member-admin.server";

const TargetSchema = z.object({ userId: z.string().uuid() });

// Which members are currently deactivated (banned). Any admin may read this so
// the member list can hide them; only super admins can change it.
export const adminListDeactivatedMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.userId);
    return { userIds: await listDeactivatedUserIds() };
  });

// Deactivate (ban) or reactivate (unban) a member. Reversible.
export const adminSetMemberDeactivated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    TargetSchema.extend({ deactivate: z.boolean() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    await requireSuperAdmin(context.userId);
    if (data.userId === context.userId) {
      throw new Error("You cannot deactivate your own account.");
    }
    await assertNotSuperAdmin(data.userId);
    return await setMemberDeactivated(data.userId, data.deactivate);
  });

// Permanently delete a member's account and all of their data.
export const adminDeleteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => TargetSchema.parse(data))
  .handler(async ({ context, data }) => {
    await requireSuperAdmin(context.userId);
    if (data.userId === context.userId) {
      throw new Error("You cannot delete your own account.");
    }
    await assertNotSuperAdmin(data.userId);
    return await deleteMemberAccount(data.userId);
  });
