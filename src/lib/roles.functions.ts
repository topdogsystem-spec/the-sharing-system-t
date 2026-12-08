// Server functions for granting/revoking app roles. Currently supports the
// "contributor" role used to give selected members early access to the
// calculator. Admin-gated: the caller must pass has_role('admin').

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireAdmin(userId: string) {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;
  const { data, error } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) {
    throw new Error("Forbidden: admin access required");
  }
  return admin;
}

// Grant or revoke the "contributor" role for a member. `grant: true` adds the
// role (idempotent); `grant: false` removes it.
export const adminSetContributor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        userId: z.string().uuid(),
        grant: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context.userId);
    if (data.grant) {
      const { error } = await admin
        .from("user_roles")
        .upsert(
          { user_id: data.userId, role: "contributor" },
          { onConflict: "user_id,role" },
        );
      if (error) throw new Error("Could not grant contributor role.");
    } else {
      const { error } = await admin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", "contributor");
      if (error) throw new Error("Could not revoke contributor role.");
    }
    return "ok";
  });
