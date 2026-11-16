// Payments webhook — called by the payment processor when an order is paid.
// Verifies a shared secret, extracts the buyer's email, and grants the
// 'premium' role to the matching Cloud auth user so they unlock the Sharing
// Plus Link button and the My Share Stats page.
//
// This is a raw HTTP endpoint (server route), not a server function, because
// it's called by an external service with its own request format.
//
// Configure in your payment processor's webhook settings:
//   URL: https://thesharingsystem.biz/api/payments-webhook
//   Secret: the PAYMENTS_WEBHOOK_SECRET value (set via the secrets form)
//
// The secret is verified from either:
//   - the "x-webhook-secret" header, or
//   - the "secret" query parameter
// compared in constant time against PAYMENTS_WEBHOOK_SECRET.

import { createFileRoute } from "@tanstack/react-router";
import {
  extractBuyerEmail,
  orderContainsPremium,
  grantPremiumByEmail,
  verifyWebhookSecret,
} from "@/lib/payments-webhook.server";

export const Route = createFileRoute("/api/payments-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Verify the shared secret from header or query param.
        const url = new URL(request.url);
        const headerSecret = request.headers.get("x-webhook-secret");
        const querySecret = url.searchParams.get("secret");

        if (!verifyWebhookSecret(headerSecret, querySecret)) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        // Parse the webhook body.
        let payload: unknown;
        try {
          const text = await request.text();
          payload = text ? JSON.parse(text) : null;
        } catch {
          return new Response(JSON.stringify({ error: "Invalid JSON" }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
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
        const headerSecret = request.headers.get("x-webhook-secret");
        const querySecret = url.searchParams.get("secret");

        if (!verifyWebhookSecret(headerSecret, querySecret)) {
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
