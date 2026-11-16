// Server-only helper that creates a Stripe Billing Portal session for the
// signed-in member so they can manage (cancel, update payment, view invoices)
// their own subscription. Stripe stays the source of truth — when a member
// cancels there, Stripe fires a webhook event that revokes the premium role.

import type { User } from "@supabase/supabase-js";

// Look up the Stripe customer ID for a member by their email. We search
// existing customers; if none exists, Stripe returns an empty list and the
// caller surfaces a friendly error.
async function findStripeCustomerByEmail(
  email: string,
  secretKey: string,
): Promise<string | null> {
  const url = `https://api.stripe.com/v1/customers?email=${encodeURIComponent(email)}&limit=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: Array<{ id: string }> };
  const customers = json.data;
  if (!Array.isArray(customers) || customers.length === 0) return null;
  return customers[0].id;
}

// Create a Stripe Billing Portal session for the member identified by their
// Cloud auth user id. Returns the hosted portal URL the client should
// redirect to.
//
// `returnUrl` is where Stripe sends the member after they finish in the
// portal — the caller passes the current origin + path.
export async function createPortalSessionForUser(
  userId: string,
  returnUrl: string,
): Promise<{ url: string } | { error: string }> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return { error: "Stripe is not configured. Please contact support." };
  }

  // Look up the member's email from Cloud auth (admin client, bypasses RLS).
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;

  const {
    data: { users },
    error: listErr,
  } = await admin.auth.admin.listUsers();

  if (listErr) {
    return { error: "Could not look up your account. Please try again." };
  }

  const match = (users as User[]).find((u) => u.id === userId);
  if (!match || !match.email) {
    return { error: "Could not find your account. Please contact support." };
  }

  // Find the Stripe customer record for this email.
  const customerId = await findStripeCustomerByEmail(match.email, secretKey);
  if (!customerId) {
    return {
      error:
        "We couldn't find an active subscription for your account. If you believe this is an error, please contact support.",
    };
  }

  // Create the portal session.
  const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      customer: customerId,
      return_url: returnUrl,
    }).toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(
      `[stripe-portal] failed to create session for ${match.email}: ${errText}`,
    );
    return {
      error:
        "We couldn't open the subscription manager right now. Please try again or contact support.",
    };
  }

  const json = (await res.json()) as { url?: string };
  if (!json.url) {
    return {
      error: "Stripe did not return a portal URL. Please contact support.",
    };
  }

  return { url: json.url };
}
