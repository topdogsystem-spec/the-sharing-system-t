import { useState, useEffect } from "react";
import { Lock, Check } from "lucide-react";
import {
  PaymentCheckoutBlock,
  isCheckoutReturn,
} from "@/integrations/payments";
import { Button } from "@/components/ui/button";

// Upgrade CTA for non-premium members. Persists the premium subscription
// price selection to localStorage (per the checkout selection contract) and
// mounts the sealed PaymentCheckoutBlock. After a successful payment, the
// webhook grants the 'premium' role server-side; the member refreshes to
// unlock the gated features.
//
// Selection key: "vibe.checkout.selection.v1"
// { items: Array<{ priceId: string; quantity: number }> }

const SELECTION_KEY = "vibe.checkout.selection.v1";
const PREMIUM_PRICE_ID = "6afb41e386561685b5865382";

export const UpgradeToPremium = () => {
  const [mounted, setMounted] = useState(false);
  const [paid, setPaid] = useState(false);

  // Persist the premium subscription selection before mounting checkout.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SELECTION_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      // Only overwrite if there's no existing selection or it's empty.
      if (
        !parsed ||
        !Array.isArray(parsed.items) ||
        parsed.items.length === 0
      ) {
        localStorage.setItem(
          SELECTION_KEY,
          JSON.stringify({
            items: [{ priceId: PREMIUM_PRICE_ID, quantity: 1 }],
          }),
        );
      }
    } catch {
      // If storage is unavailable, the block reads the selection as empty.
      try {
        localStorage.setItem(
          SELECTION_KEY,
          JSON.stringify({
            items: [{ priceId: PREMIUM_PRICE_ID, quantity: 1 }],
          }),
        );
      } catch {
        /* ignore */
      }
    }
  }, []);

  // Reopen the modal after a redirect payment return.
  useEffect(() => {
    if (isCheckoutReturn()) {
      setMounted(true);
    }
  }, []);

  if (paid) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Check className="h-6 w-6" />
        </div>
        <h3 className="font-heading text-xl font-bold">Payment received!</h3>
        <p className="max-w-md text-sm text-muted-foreground">
          Your premium access is being activated. Refresh the page in a moment
          to unlock Sharing Plus Link and your share stats.
        </p>
        <Button onClick={() => window.location.reload()} className="mt-2">
          Refresh now
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 rounded-xl border border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 p-4 sm:p-6 text-center w-full">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
        <Lock className="h-7 w-7" />
      </div>
      <div>
        <h2 className="mb-2 font-heading text-2xl font-bold">
          Unlock Sharing Plus Link &amp; My Sharing Stats
        </h2>
        <p className="mx-auto max-w-lg text-sm text-muted-foreground">
          Upgrade to{" "}
          <span className="font-semibold text-primary">
            Sharing System Plus
          </span>{" "}
          to create credit-bearing share links for every video, build
          multi-video bundle pages, and track your shares with detailed
          analytics — views, Buy Now clicks, completions, and more.
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        <div className="flex items-baseline gap-1">
          <span className="font-heading text-4xl font-extrabold text-primary">
            $5
          </span>
          <span className="text-sm font-medium text-muted-foreground">
            / month
          </span>
        </div>
        <ul className="space-y-1.5 text-left text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-primary" />
            Sharing Plus Link on every video
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-primary" />
            Multi-video bundle share pages
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-primary" />
            Detailed share analytics dashboard
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-primary" />
            Name and track each shared link
          </li>
        </ul>
      </div>

      {!mounted ? (
        <Button
          size="lg"
          className="mt-2 rounded-full px-8 text-base font-semibold"
          onClick={() => setMounted(true)}
        >
          Upgrade to Share Plus
        </Button>
      ) : (
        <div className="w-full max-w-5xl">
          <PaymentCheckoutBlock
            onSuccess={() => setPaid(true)}
            fields={{ address: { country: "hidden" } }}
          />
        </div>
      )}
    </div>
  );
};
