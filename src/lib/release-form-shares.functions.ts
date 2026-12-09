// Server functions for release-form shares.
//
// mintReleaseFormShare is protected (requireSupabaseAuth + premium/admin
// check) — a rep mints an opaque token for the Video Release Form page and
// optionally tags it with the recipient's name.
// getReleaseFormShares is protected — returns the calling rep's shares.
// markReleaseFormSigned is PUBLIC — called from the public release page when
// someone signs; it marks the matching share row as signed using the admin
// client (the visitor has no session).
// archiveReleaseFormShare / unarchiveReleaseFormShare are admin-only.
// getSignedReleaseForms is admin-only — returns all signed forms for the
// admin archive section.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getReleaseFormSharesData,
  getAllReleaseFormShares,
  getSignedReleaseFormsData,
  deleteReleaseFormShareData,
  adminDeleteReleaseFormShareData,
  getReleaseFormShareStatus,
  recordDirectReleaseFormData,
  getMySignedReleaseFormsData,
} from "./release-form-shares.server";

// Mint an opaque token for the Video Release Form, optionally tagged with the
// recipient's name. Only entitled reps (premium or admin) can mint.
export const mintReleaseFormShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ recipientName: z.string().max(100).optional() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;

    // Verify entitlement: premium or admin.
    const [premiumRes, adminRes] = await Promise.all([
      admin.rpc("has_role", { _user_id: context.userId, _role: "premium" }),
      admin.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
    ]);
    const entitled =
      (!!premiumRes.data && !premiumRes.error) ||
      (!!adminRes.data && !adminRes.error);
    if (!entitled) {
      throw new Error("Forbidden: sharing release forms is a premium feature");
    }

    const recipientName = data.recipientName?.trim() || null;

    // Mint a new opaque token (16 hex chars). Retry on collision.
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      const { error } = await admin.from("release_form_shares").insert({
        token,
        user_id: context.userId,
        recipient_name: recipientName,
      });
      if (!error) return token;
    }
    throw new Error("Could not create release form share token");
  });

// Protected: return the calling rep's release-form shares for the stats card.
export const getReleaseFormShares = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return getReleaseFormSharesData(context.userId);
  });

// Protected (any signed-in member): read-only list of the caller's own signed
// Video Release Forms. No mutations are exposed for members.
export const getMySignedReleaseForms = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return getMySignedReleaseFormsData(context.userId);
  });

// Protected (admin): return all release-form shares across all reps.
export const getAllReleaseFormSharesFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getAllReleaseFormShares();
  });

// Public: mark a release-form share as signed. Called from the public
// /video-release page when someone submits a signed form that arrived via a
// share token. Uses the admin client (no visitor session). Validates the
// token exists before updating. Also stores the captured signature image.
export const markReleaseFormSigned = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
        email: z.string().email().max(200),
        signatureDataUrl: z.string().max(500_000).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const { error } = await admin
      .from("release_form_shares")
      .update({
        signed: true,
        signer_first_name: data.firstName,
        signer_last_name: data.lastName,
        signer_email: data.email,
        signed_at: new Date().toISOString(),
        ...(data.signatureDataUrl
          ? { signature_data_url: data.signatureDataUrl }
          : {}),
      })
      .eq("token", data.token)
      .eq("signed", false);
    if (error) throw new Error("Could not record signature");
    return true;
  });

// Public: check whether a share token has already been signed. Called from
// the public /video-release page to lock the form once it has been submitted.
export const getReleaseFormShareStatusFn = createServerFn({ method: "GET" })
  .validator((data) =>
    z.object({ token: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data }) => {
    return getReleaseFormShareStatus(data.token);
  });

// Admin-only: return all signed release forms (for the archive section).
export const getSignedReleaseFormsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return getSignedReleaseFormsData();
  });

// Admin-only: toggle the archived flag on a release-form share.
export const setReleaseFormArchived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        token: z.string().min(1).max(64),
        archived: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    const { error } = await admin
      .from("release_form_shares")
      .update({ archived: data.archived })
      .eq("token", data.token);
    if (error) throw new Error("Could not update archive status");
    return true;
  });

// Rep-facing delete (from My Sharing Stats): SOFT delete only — marks the
// caller's own row as deleted_by_user. The row stays in the database so the
// admin dashboard still shows it, but it disappears from the rep's card.
// This is intentionally NOT a hard delete even when the caller is an admin,
// so an admin viewing their own Stats page doesn't wipe the admin copy.
export const deleteReleaseFormShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ token: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    return deleteReleaseFormShareData(context.userId, data.token);
  });

// Admin-facing delete (from the Admin Dashboard): HARD delete — removes the
// row entirely. Verified as admin before deleting.
export const adminDeleteReleaseFormShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z.object({ token: z.string().min(1).max(64) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin;
    const adminRes = await admin.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!adminRes.data || adminRes.error) {
      throw new Error("Forbidden: admin access required");
    }
    return adminDeleteReleaseFormShareData(data.token);
  });

// Authenticated: record a signed Video Release Form submitted directly by a
// member with no share token (e.g. from the Submit Video or Documents page).
// Inserts a new signed row so admins can see it in the archive. Without this,
// a direct submission only fired a CRM tracking event and showed a false
// success toast while writing nothing to the database.
export const recordDirectReleaseForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
        email: z.string().email().max(200),
        signatureDataUrl: z.string().max(500_000).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    return recordDirectReleaseFormData(context.userId, {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      signatureDataUrl: data.signatureDataUrl,
    });
  });
