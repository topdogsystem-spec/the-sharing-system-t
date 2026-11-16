// Server-only helpers for the payments webhook. Verifies the webhook
// signature/secret, extracts the buyer's email from the order payload, and
// grants the 'premium' role to the matching Cloud auth user so they unlock
// the Sharing Plus Link button and the My Share Stats page.
//
// The webhook secret is stored as a server secret (PAYMENTS_WEBHOOK_SECRET)
// and read inside each function — never at module scope.
//
// Supports two verification modes:
//   1. Stripe — HMAC-SHA256 signature in the `stripe-signature` header.
//      Format: t=<timestamp>,v1=<hex-signature>
//      Signature = HMAC-SHA256(signing_secret, "{timestamp}.{raw_body}")
//   2. Simple shared secret — value sent in `x-webhook-secret` header or
//      `?secret=` query param (for non-Stripe processors).

import { createHmac } from "node:crypto";
import type { User } from "@supabase/supabase-js";

// The product/price that grants premium access. Only orders containing this
// price id unlock the feature. From list_payment_products.
export const PREMIUM_PRICE_ID = "6afb41e386561685b5865382";

// Stripe webhook event types that indicate a successful payment for the
// premium subscription. Any of these should trigger the premium grant.
const STRIPE_SUCCESS_EVENT_TYPES = [
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_succeeded",
];

// Stripe webhook event types that indicate the premium subscription has ended
// or failed — the member should lose premium access.
const STRIPE_REVOCATION_EVENT_TYPES = [
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "invoice.payment_failed",
];

// Verify a Stripe webhook signature using HMAC-SHA256.
// Stripe-Signature header format: t=1234567890,v1=abc123...,v0=...
function verifyStripeSignature(
  secret: string,
  signatureHeader: string,
  rawBody: string,
): boolean {
  const parts = signatureHeader.split(",");
  let timestamp = "";
  const v1Signatures: string[] = [];

  for (const part of parts) {
    const [key, ...rest] = part.split("=");
    const value = rest.join("=");
    if (key === "t") timestamp = value;
    if (key === "v1") v1Signatures.push(value);
  }

  if (!timestamp || v1Signatures.length === 0) return false;

  // Stripe signs: "{timestamp}.{raw_request_body}"
  const payload = `${timestamp}.${rawBody}`;
  const expectedSig = createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  // Constant-time comparison against each provided signature.
  for (const sig of v1Signatures) {
    const a = Buffer.from(expectedSig);
    const b = Buffer.from(sig);
    if (a.length !== b.length) continue;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a[i] ^ b[i];
    }
    if (diff === 0) return true;
  }

  return false;
}

// Verify the webhook request. Tries Stripe signature first, then falls back
// to a simple shared-secret comparison (header or query param).
export function verifyWebhookSecret(
  stripeSignature: string | null,
  sharedSecret: string | null,
  queryValue: string | null,
  rawBody: string,
): boolean {
  const secret = process.env.PAYMENTS_WEBHOOK_SECRET;
  if (!secret) return false;

  // Stripe: HMAC-SHA256 signature in the stripe-signature header.
  if (stripeSignature) {
    return verifyStripeSignature(secret, stripeSignature, rawBody);
  }

  // Simple shared secret (header or query param) for non-Stripe processors.
  const provided = sharedSecret || queryValue;
  if (!provided) return false;

  const a = Buffer.from(secret);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// Extract the buyer email from a webhook payload. Handles Stripe event
// format (data.object.customer_email) and common GHL/flat formats.
export function extractBuyerEmail(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;

  // Stripe webhook event: { type, data: { object: { customer_email, ... } } }
  if (
    typeof root["type"] === "string" &&
    root["data"] &&
    typeof root["data"] === "object"
  ) {
    const data = root["data"] as Record<string, unknown>;
    const obj = data["object"] as Record<string, unknown> | undefined;
    if (obj && typeof obj === "object") {
      const customerEmail = obj["customer_email"];
      if (typeof customerEmail === "string" && customerEmail.includes("@")) {
        return customerEmail;
      }

      const receiptEmail = obj["receipt_email"];
      if (typeof receiptEmail === "string" && receiptEmail.includes("@")) {
        return receiptEmail;
      }

      const customerDetails = obj["customer_details"] as
        Record<string, unknown> | undefined;
      if (customerDetails && typeof customerDetails === "object") {
        const email = customerDetails["email"];
        if (typeof email === "string" && email.includes("@")) return email;
      }

      // Some Stripe events carry the email on the customer object (nested).
      const billingDetails = obj["billing_details"] as
        Record<string, unknown> | undefined;
      if (billingDetails && typeof billingDetails === "object") {
        const email = billingDetails["email"];
        if (typeof email === "string" && email.includes("@")) return email;
      }
    }
  }

  // Direct fields (GHL and other flat formats)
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

// Check whether the order payload contains the premium subscription price.
// For Stripe events, any successful payment event type qualifies (the only
// product is the premium subscription). For GHL, checks the priceId.
export function orderContainsPremium(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const root = payload as Record<string, unknown>;

  // Stripe webhook event: check the event type.
  if (typeof root["type"] === "string") {
    return STRIPE_SUCCESS_EVENT_TYPES.includes(root["type"] as string);
  }

  // GHL format: check top-level priceId and lines[].priceId.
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

// Check whether the webhook payload indicates the premium subscription has
// ended or failed (cancellation, pause, or failed payment). For Stripe events,
// checks the event type against the revocation list.
export function orderRevokesPremium(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const root = payload as Record<string, unknown>;
  if (typeof root["type"] === "string") {
    return STRIPE_REVOCATION_EVENT_TYPES.includes(root["type"] as string);
  }
  return false;
}

// Revoke the 'premium' role from the Cloud auth user matching the given email.
// Uses the admin client (bypasses RLS) — only ever called from the verified
// webhook handler. Idempotent: deleting a non-existent row is a no-op.
// Also records the cancellation in premium_subscriptions (status='canceled')
// so the admin dashboard can distinguish "canceled" from "never subscribed".
export async function revokePremiumByEmail(
  email: string,
): Promise<{ revoked: boolean; userId: string | null; reason?: string }> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  // Look up the auth user by email.
  const {
    data: { users },
    error: listErr,
  } = await admin.auth.admin.listUsers();

  if (listErr) {
    return { revoked: false, userId: null, reason: "listUsers failed" };
  }

  const match = (users as User[]).find(
    (u) => u.email?.toLowerCase() === email.toLowerCase(),
  );

  if (!match) {
    return { revoked: false, userId: null, reason: "no user with that email" };
  }

  // Delete the premium role row (idempotent).
  const { error: delErr } = await admin
    .from("user_roles")
    .delete()
    .eq("user_id", match.id)
    .eq("role", "premium");

  if (delErr) {
    return {
      revoked: false,
      userId: match.id,
      reason: delErr.message,
    };
  }

  // Record the cancellation status for reporting.
  await admin.from("premium_subscriptions").upsert(
    {
      user_id: match.id,
      email: match.email ?? email,
      status: "canceled",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  return { revoked: true, userId: match.id };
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

  // Record the active subscription status for reporting.
  await admin.from("premium_subscriptions").upsert(
    {
      user_id: match.id,
      email: match.email ?? email,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  return { granted: true, userId: match.id };
}
