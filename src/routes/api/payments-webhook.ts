// Payments webhook — called by the payment processor when an order is paid.
// Verifies the request signature (Stripe HMAC or simple shared secret),
// extracts the buyer's email, and grants the 'premium' role to the matching
// Cloud auth user so they unlock the Sharing Plus Link button and the My
// Share Stats page.
//
// This is a raw HTTP endpoint (server route), not a server function, because
// it's called by an external service with its own request format.
//
// Stripe webhook configuration:
//   URL: https://thesharingsystem.biz/api/payments-webhook
//   The signing secret (whsec_...) is stored as PAYMENTS_WEBHOOK_SECRET.
//   Stripe sends the signature in the `stripe-signature` header:
//     t=<timestamp>,v1=<hex-signature>
//   where v1 = HMAC-SHA256(signing_secret, "{timestamp}.{raw_body}")
//
// Non-Stripe processors can use the simple shared secret instead:
//   - the "x-webhook-secret" header, or
//   - the "secret" query parameter
//   compared in constant time against PAYMENTS_WEBHOOK_SECRET.

import { createFileRoute } from "@tanstack/react-router";
import {
  extractBuyerEmail,
  orderContainsPremium,
  orderRevokesPremium,
  grantPremiumByEmail,
  revokePremiumByEmail,
  verifyWebhookSecret,
} from "@/lib/payments-webhook.server";

export const Route = createFileRoute("/api/payments-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const stripeSignature = request.headers.get("stripe-signature");
        const headerSecret = request.headers.get("x-webhook-secret");
        const querySecret = url.searchParams.get("secret");

        // Read the raw body first — Stripe signature verification needs it.
        const rawBody = await request.text();

        if (
          !verifyWebhookSecret(
            stripeSignature,
            headerSecret,
            querySecret,
            rawBody,
          )
        ) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        // Parse the webhook body.
        let payload: unknown;
        try {
          payload = rawBody ? JSON.parse(rawBody) : null;
        } catch {
          return new Response(JSON.stringify({ error: "Invalid JSON" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }

        // If this is a revocation event (cancellation, pause, failed payment),
        // revoke the premium role instead of granting it.
        if (orderRevokesPremium(payload)) {
          const email = extractBuyerEmail(payload);
          if (!email) {
            return new Response(
              JSON.stringify({ error: "No buyer email found in payload" }),
              { status: 400, headers: { "content-type": "application/json" } },
            );
          }
          const result = await revokePremiumByEmail(email);
          if (!result.revoked) {
            console.error(
              `[payments-webhook] could not revoke premium for ${email}: ${result.reason}`,
            );
          }
          return new Response(
            JSON.stringify({
              ok: true,
              revoked: result.revoked,
              userId: result.userId,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }

        // Only process orders that contain the premium subscription price.
        if (!orderContainsPremium(payload)) {
          return new Response(
            JSON.stringify({ ok: true, skipped: "not a premium order" }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }

        // Extract the buyer's email.
        const email = extractBuyerEmail(payload);
        if (!email) {
          return new Response(
            JSON.stringify({ error: "No buyer email found in payload" }),
            { status: 400, headers: { "content-type": "application/json" } },
          );
        }

        // Grant the premium role.
        const result = await grantPremiumByEmail(email);

        if (!result.granted) {
          // If the user doesn't exist yet, return 200 so the processor doesn't
          // retry endlessly — they can re-subscribe after creating an account.
          // Log server-side only; don't leak details to the caller.
          console.error(
            `[payments-webhook] could not grant premium to ${email}: ${result.reason}`,
          );
          return new Response(
            JSON.stringify({ ok: true, granted: false, reason: result.reason }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }

        return new Response(
          JSON.stringify({ ok: true, granted: true, userId: result.userId }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const stripeSignature = request.headers.get("stripe-signature");
        const headerSecret = request.headers.get("x-webhook-secret");
        const querySecret = url.searchParams.get("secret");

        if (
          !verifyWebhookSecret(stripeSignature, headerSecret, querySecret, "")
        ) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        return new Response(
          JSON.stringify({ ok: true, message: "webhook configured" }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    },
  },
});
