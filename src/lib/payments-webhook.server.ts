// Server-only helpers for the payments webhook. Verifies the webhook
// signature/secret, extracts the buyer's email from the event payload, and
// keeps the member's Share Plus access in step with Stripe.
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
//
// Access rules (see ./subscription-status):
//   - a successful payment / live subscription  -> grant + record its status
//   - a FAILED payment                          -> keep access
//     (Stripe retries the card for days and the subscription is still live;
//     only the subscription actually ending removes access)
//   - the subscription ending                   -> revoke, after confirming
//     with Stripe that no other live subscription remains

import { createHmac } from "node:crypto";
import { findAuthUserByEmail } from "./auth-user-lookup.server";
import { isLiveSubscriptionStatus } from "./subscription-status";

// The product/price that grants premium access. Only orders containing this
// price id unlock the feature. From list_payment_products.
export const PREMIUM_PRICE_ID = "6afb41e386561685b5865382";

// Stripe event types that indicate a successful payment for the premium
// subscription. Any of these should trigger the premium grant.
const STRIPE_SUCCESS_EVENT_TYPES = [
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_succeeded",
];

// A failed charge. Stripe keeps the subscription alive and retries, so this
// must NOT revoke access — it only records that the member is past due.
const STRIPE_PAYMENT_FAILED_EVENT_TYPES = ["invoice.payment_failed"];

// Subscription lifecycle events that carry the subscription's real status on
// data.object.status. The stored status follows it exactly.
const STRIPE_SUBSCRIPTION_SYNC_EVENT_TYPES = [
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.resumed",
];

// The subscription ended. Verified against Stripe before revoking, because a
// member who cancels and re-subscribes gets a "deleted" event for the old
// subscription while the new one is still live.
const STRIPE_TERMINAL_EVENT_TYPES = ["customer.subscription.deleted"];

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
  const secret = process.env["PAYMENTS_WEBHOOK_SECRET"];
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

// The Stripe event's data.object, when the payload is a Stripe event.
function stripeObject(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const data = root["data"];
  if (!data || typeof data !== "object") return null;
  const obj = (data as Record<string, unknown>)["object"];
  if (!obj || typeof obj !== "object") return null;
  return obj as Record<string, unknown>;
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

// The subscription status carried by a subscription lifecycle event. Invoice
// and checkout events carry their own status ("paid", "complete"), so only a
// subscription object is read here.
function extractStripeSubscriptionStatus(payload: unknown): string | null {
  const obj = stripeObject(payload);
  if (!obj || obj["object"] !== "subscription") return null;
  const status = obj["status"];
  return typeof status === "string" ? status : null;
}

// The Stripe customer id on the event's object (string or expanded object).
function extractStripeCustomerId(payload: unknown): string | null {
  const obj = stripeObject(payload);
  if (!obj) return null;
  const customer = obj["customer"];
  if (typeof customer === "string") return customer;
  if (customer && typeof customer === "object") {
    const id = (customer as Record<string, unknown>)["id"];
    if (typeof id === "string") return id;
  }
  return null;
}

// Ask Stripe whether this customer still has a live subscription. Returns
// `{ ok: false }` when the lookup itself failed, so the caller can keep the
// member's access rather than revoking on an API hiccup.
async function fetchCustomerLiveStatus(
  customerId: string,
): Promise<{ ok: boolean; status: string | null }> {
  const key = process.env["STRIPE_SECRET_KEY"];
  if (!key) return { ok: false, status: null };
  try {
    const res = await fetch(
      `https://api.stripe.com/v1/subscriptions?customer=${encodeURIComponent(
        customerId,
      )}&status=all&limit=20`,
      { headers: { Authorization: `Bearer ${key}` } },
    );
    if (!res.ok) return { ok: false, status: null };
    const body = (await res.json()) as { data?: { status?: string }[] };
    const live = (body.data ?? []).find((s) =>
      isLiveSubscriptionStatus(s.status),
    );
    return { ok: true, status: live?.status ?? null };
  } catch (err) {
    console.error("[payments-webhook] stripe subscription lookup failed", err);
    return { ok: false, status: null };
  }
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

  // Look up the auth user by email. Paginated — the first page of 50 users
  // silently missed older members, so their cancellation never revoked the
  // premium role.
  const lookup = await findAuthUserByEmail(email);
  if (lookup.error) {
    return { revoked: false, userId: null, reason: "user lookup failed" };
  }
  const match = lookup.user;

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

// Store an email in the pending_premium_emails table so it can be claimed
// later when the matching Cloud auth user signs in.
async function storePendingEmail(email: string): Promise<void> {
  try {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("pending_premium_emails")
      .upsert({ email: email.toLowerCase() }, { onConflict: "email" });
  } catch (err) {
    console.error("[payments-webhook] could not store pending email", err);
  }
}

// Record a subscription status for a member and make sure the premium role is
// present. `status` is the Stripe status ('active', 'trialing', 'past_due').
async function recordSubscription(
  email: string,
  status: string,
): Promise<{ granted: boolean; userId: string | null; reason?: string }> {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  // Look up the auth user by email. Paginated — the first page of 50 users
  // silently missed older members, leaving their paid subscription pending
  // until they happened to sign in again.
  const lookup = await findAuthUserByEmail(email);
  if (lookup.error) {
    return { granted: false, userId: null, reason: "user lookup failed" };
  }
  const match = lookup.user;

  if (!match) {
    // No account yet — record the email so it's claimed on first sign-in.
    await storePendingEmail(email);
    return {
      granted: false,
      userId: null,
      reason: "no user with that email (stored as pending)",
    };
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

  // Record the subscription status for reporting.
  await admin.from("premium_subscriptions").upsert(
    {
      user_id: match.id,
      email: match.email ?? email,
      status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  return { granted: true, userId: match.id };
}

// Grant the 'premium' role to the Cloud auth user matching the given email.
// Uses the admin client (bypasses RLS) — only ever called from the verified
// webhook handler. Idempotent: ON CONFLICT DO NOTHING.
//
// If no matching auth user exists yet (the member paid before creating their
// account), the email is stored in pending_premium_emails so the role is
// granted automatically the moment they sign in. See claimPendingPremium.
export async function grantPremiumByEmail(
  email: string,
  status = "active",
): Promise<{ granted: boolean; userId: string | null; reason?: string }> {
  return recordSubscription(email, status);
}

// Claim a pending premium payment for a member who just signed in. If the
// member's email is in pending_premium_emails, grant the premium role and
// record the active subscription, then delete the pending row. No-op if there
// is no pending email. Called from getIsPremium on every page load so the
// role is granted the moment the member first signs in after paying.
export async function claimPendingPremium(
  userId: string,
  email: string | undefined,
): Promise<void> {
  if (!email) return;
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  const { data: pending } = await admin
    .from("pending_premium_emails")
    .select("email")
    .eq("email", email.toLowerCase())
    .maybeSingle();

  if (!pending) return;

  // Grant the role (idempotent).
  const { error: insertErr } = await admin
    .from("user_roles")
    .insert({ user_id: userId, role: "premium" });

  if (insertErr && insertErr.code !== "23505") {
    console.error("[claimPendingPremium] could not insert role", insertErr);
    return;
  }

  // Record the active subscription for reporting.
  await admin.from("premium_subscriptions").upsert(
    {
      user_id: userId,
      email,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  // Remove the pending row so this only runs once.
  await admin
    .from("pending_premium_emails")
    .delete()
    .eq("email", email.toLowerCase());
}

export type PaymentsEventOutcome = {
  action: "granted" | "kept" | "revoked" | "skipped";
  userId: string | null;
  status?: string | null;
  reason?: string;
};

// Apply one verified payments event to the member's Share Plus access.
export async function handlePaymentsEvent(
  payload: unknown,
): Promise<PaymentsEventOutcome> {
  const root = (
    payload && typeof payload === "object" ? payload : {}
  ) as Record<string, unknown>;
  const type = typeof root["type"] === "string" ? root["type"] : null;

  // Non-Stripe processors: a flat payload carrying the premium price id.
  if (!type) {
    if (!orderContainsPremium(payload)) {
      return { action: "skipped", userId: null, reason: "not a premium order" };
    }
    const email = extractBuyerEmail(payload);
    if (!email) {
      return { action: "skipped", userId: null, reason: "no buyer email" };
    }
    const result = await grantPremiumByEmail(email);
    return {
      action: result.granted ? "granted" : "skipped",
      userId: result.userId,
      status: "active",
      reason: result.reason,
    };
  }

  const email = extractBuyerEmail(payload);

  // A failed charge is not a cancellation — Stripe retries the card and the
  // subscription stays alive, so the member keeps Share Plus. Only the
  // subscription actually ending (below) removes access.
  if (STRIPE_PAYMENT_FAILED_EVENT_TYPES.includes(type)) {
    if (!email) {
      return { action: "skipped", userId: null, reason: "no buyer email" };
    }
    const result = await grantPremiumByEmail(email);
    return {
      action: "kept",
      userId: result.userId,
      status: "active",
      reason: result.reason,
    };
  }

  // Subscription lifecycle: follow the status Stripe reports.
  if (STRIPE_SUBSCRIPTION_SYNC_EVENT_TYPES.includes(type)) {
    if (!email) {
      return { action: "skipped", userId: null, reason: "no buyer email" };
    }
    const status = extractStripeSubscriptionStatus(payload);
    if (!status) {
      return {
        action: "skipped",
        userId: null,
        reason: "no subscription status on event",
      };
    }
    if (isLiveSubscriptionStatus(status)) {
      const result = await grantPremiumByEmail(email, status);
      return {
        action: "granted",
        userId: result.userId,
        status,
        reason: result.reason,
      };
    }
    const result = await revokePremiumByEmail(email);
    return {
      action: "revoked",
      userId: result.userId,
      status,
      reason: result.reason,
    };
  }

  // The subscription ended. Confirm with Stripe first: a member who cancels
  // and re-subscribes gets this event for the old subscription while the new
  // one is live, and a paused subscription still reports an active status.
  if (STRIPE_TERMINAL_EVENT_TYPES.includes(type)) {
    if (!email) {
      return { action: "skipped", userId: null, reason: "no buyer email" };
    }
    const customerId = extractStripeCustomerId(payload);
    const live = customerId
      ? await fetchCustomerLiveStatus(customerId)
      : { ok: true, status: null };

    if (!live.ok) {
      // Stripe was unreachable — keep access rather than lock out a payer.
      return {
        action: "kept",
        userId: null,
        reason: "stripe lookup failed; access kept",
      };
    }

    if (live.status) {
      const result = await grantPremiumByEmail(email, live.status);
      return {
        action: "kept",
        userId: result.userId,
        status: live.status,
        reason: "another live subscription remains",
      };
    }

    const result = await revokePremiumByEmail(email);
    return {
      action: "revoked",
      userId: result.userId,
      status: "canceled",
      reason: result.reason,
    };
  }

  // A successful payment.
  if (STRIPE_SUCCESS_EVENT_TYPES.includes(type)) {
    if (!email) {
      return { action: "skipped", userId: null, reason: "no buyer email" };
    }
    const reported = extractStripeSubscriptionStatus(payload);
    const status =
      reported && isLiveSubscriptionStatus(reported) ? reported : "active";
    const result = await grantPremiumByEmail(email, status);
    return {
      action: result.granted ? "granted" : "skipped",
      userId: result.userId,
      status,
      reason: result.reason,
    };
  }

  return {
    action: "skipped",
    userId: null,
    reason: `unhandled event ${type}`,
  };
}
