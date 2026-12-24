// Payments webhook — called by the payment processor when an order is paid or
// a subscription changes. Verifies the request signature (Stripe HMAC or
// simple shared secret) and keeps the member's Share Plus access in step with
// Stripe.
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
//
// Every handled event returns 200 so the processor never retries forever; the
// outcome is logged server-side only.

import { createFileRoute } from "@tanstack/react-router";
import {
  handlePaymentsEvent,
  verifyWebhookSecret,
} from "@/lib/payments-webhook.server";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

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
          return json({ error: "Unauthorized" }, 401);
        }

        // Parse the webhook body.
        let payload: unknown;
        try {
          payload = rawBody ? JSON.parse(rawBody) : null;
        } catch {
          return json({ error: "Invalid JSON" }, 400);
        }

        const outcome = await handlePaymentsEvent(payload);

        if (outcome.action === "skipped" && outcome.reason) {
          console.error(`[payments-webhook] skipped: ${outcome.reason}`);
        }

        return json({ ok: true, ...outcome });
      },
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const stripeSignature = request.headers.get("stripe-signature");
        const headerSecret = request.headers.get("x-webhook-secret");
        const querySecret = url.searchParams.get("secret");

        if (
          !verifyWebhookSecret(stripeSignature, headerSecret, querySecret, "")
        ) {
          return json({ error: "Unauthorized" }, 401);
        }

        return json({ ok: true, message: "webhook configured" });
      },
    },
  },
});
