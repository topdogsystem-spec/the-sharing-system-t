// Server functions for super-admin user impersonation ("switch to user").
//
// impersonateUser: super_admin only. Generates a short-lived impersonation
// session for a target user by calling the Auth Admin API, then returns the
// access_token + refresh_token so the client can swap its own session in.
// The caller's own user id is stashed in localStorage on the client so the
// "Switch back" control can restore the original session.
//
// endImpersonation: no-op on the server (the client restores its own stored
// session), but kept as a server function so we can record/audit the end of
// an impersonation session if needed in the future.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// A minimal shape of the access/refresh token pair returned by the Auth
// Admin API's generateLink / sign-in-as-user flow. We only forward what the
// browser client needs to seed a new session.
export type ImpersonationSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at: number;
  target_user_id: string;
  target_email: string;
};

export const impersonateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ targetUserId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify the caller is a super_admin. has_role('admin') would pass for
    // regular admins too, so we check super_admin explicitly here.
    const { data: roleOk, error: roleErr } = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (roleErr || !roleOk) {
      throw new Error("Forbidden: super-admin access required");
    }

    // Look up the target user so we can return their email for the banner.
    const { data: targetUser, error: userErr } =
      await admin.auth.admin.getUserById(data.targetUserId);
    if (userErr || !targetUser.user) {
      throw new Error("Target user not found");
    }

    // Mint an impersonation session for the target user. The Auth Admin API
    // issues a real access/refresh token pair scoped to that user, so RLS
    // and auth.uid() treat every subsequent client call as that user.
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: targetUser.user.email ?? "",
    });
    if (linkErr || !link?.properties) {
      throw new Error(
        `Could not start impersonation: ${linkErr?.message ?? "unknown error"}`,
      );
    }

    const props = link.properties as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      expires_at?: number;
    };

    if (!props.access_token || !props.refresh_token) {
      throw new Error("Could not start impersonation: no session tokens");
    }

    return {
      access_token: props.access_token,
      refresh_token: props.refresh_token,
      expires_in: props.expires_in ?? 3600,
      expires_at: props.expires_at ?? 0,
      target_user_id: data.targetUserId,
      target_email: targetUser.user.email ?? "",
    } satisfies ImpersonationSession;
  });
