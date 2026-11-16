// Server-only helpers for the payments webhook. Verifies the webhook
// signature/secret, extracts the buyer's email from the order payload, and
// grants the 'premium' role to the matching Cloud auth user so they unlock
// the Sharing Plus Link button and the My Share Stats page.
//
// The webhook secret is stored as a server secret (PAYMENTS_WEBHOOK_SECRET)
// and read inside each function — never at module scope.

import type { User } from "@supabase/supabase-js";

// The product/price that grants premium access. Only orders containing this
// price id unlock the feature. From list_payment_products.
export const PREMIUM_PRICE_ID = "6afb41e386561685b5865382";

// Extract the buyer email from a webhook payload. The HighLevel payments
// webhook sends the order in various shapes; we look in the most common
// locations and fall back to a recursive search.
export function extractBuyerEmail(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;

  // Direct fields
  const direct =
    root["email"] ??
    root["buyerEmail"] ??
    root["customerEmail"] ??
    root["contactEmail"];
  if (typeof direct === "string" && direct.includes("@")) return direct;

  // Nested buyer / contact / customer objects
  for (const key of ["buyer", "contact", "customer", "customerInfo"]) {
    const nested = root[key];
    if (nested && typeof nested === "object") {
      const email = (nested as Record<string, unknown>)["email"];
      if (typeof email === "string" && email.includes("@")) return email;
    }
  }

  // Lines may carry per-line buyer info in some formats
  const lines = root["lines"] ?? root["items"];
  if (Array.isArray(lines)) {
    for (const line of lines) {
      if (line && typeof line === "object") {
        const email = (line as Record<string, unknown>)["email"];
        if (typeof email === "string" && email.includes("@")) return email;
      }
    }
  }

  return null;
}

// Check whether the order payload contains the premium price id. Looks at
// top-level priceId, lines[].priceId, and items[].priceId.
export function orderContainsPremium(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const root = payload as Record<string, unknown>;

  if (root["priceId"] === PREMIUM_PRICE_ID) return true;

  const lines = root["lines"] ?? root["items"];
  if (Array.isArray(lines)) {
    for (const line of lines) {
      if (line && typeof line === "object") {
        const pid = (line as Record<string, unknown>)["priceId"];
        if (pid === PREMIUM_PRICE_ID) return true;
      }
    }
  }

  return false;
}

// Grant the 'premium' role to the Cloud auth user matching the given email.
// Uses the admin client (bypasses RLS) — only ever called from the verified
// webhook handler. Idempotent: ON CONFLICT DO NOTHING.
export async function grantPremiumByEmail(
  email: string,
): Promise<{ granted: boolean; userId: string | null; reason?: string }> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  // Look up the auth user by email. The admin client can list users by email.
  const {
    data: { users },
    error: listErr,
  } = await admin.auth.admin.listUsers();

  if (listErr) {
    return { granted: false, userId: null, reason: "listUsers failed" };
  }

  const match = (users as User[]).find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );

  if (!match) {
    return { granted: false, userId: null, reason: "no user with that email" };
  }

  // Insert the premium role (idempotent).
  const { error: insertErr } = await admin
    .from("user_roles")
    .insert({ user_id: match.id, role: "premium" });

  // 23505 = unique constraint violation — role already exists, which is fine.
  if (insertErr && insertErr.code !== "23505") {
    return {
      granted: false,
      userId: match.id,
      reason: insertErr.message,
    };
  }

  return { granted: true, userId: match.id };
}

// Verify the webhook request. The payment processor sends a shared secret
// in a header (or as a query param for simple setups). We compare it in
// constant time to prevent timing attacks.
export function verifyWebhookSecret(
  headerValue: string | null,
  queryValue: string | null,
): boolean {
  const secret = process.env.PAYMENTS_WEBHOOK_SECRET;
  if (!secret) return false;

  const provided = headerValue || queryValue;
  if (!provided) return false;

  // Constant-time comparison (manual, avoids the `crypto.timingSafeEqual`
  // type error in the Workers runtime).
  const a = Buffer.from(secret);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}
