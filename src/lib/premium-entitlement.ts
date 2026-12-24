// One definition of "this member has Share Plus", shared by the client-facing
// premium check and every server-side gate (minting share links, bundles,
// release-form links, the rep dashboard).
//
// Why this module exists: the entitlement rule used to be written twice. The
// premium check counted an ACTIVE SUBSCRIPTION as premium, but the share
// server functions only accepted the 'premium' ROLE. A paying subscriber whose
// role row was missing or lagging therefore saw the Sharing Plus Link button
// (client said premium) and got a red "Copy failed" toast on every click
// (server said forbidden). Keeping the rule in one pure function means the two
// sides can never drift apart again.

export type PremiumSignals = {
  /** The member holds the 'premium' role (paid, or the 30-day promotion). */
  premiumRole: boolean;
  /** The member holds the 'admin' (or 'super_admin') role. */
  adminRole: boolean;
  /**
   * The billing record still grants access — premium_subscriptions.status is
   * a live Stripe status ('active', 'trialing', or 'past_due'; see
   * ./subscription-status). A failed charge keeps access while Stripe retries.
   */
  activeSubscription: boolean;
};

// Premium access for member-facing features. The billing record is the source
// of truth for a paying member, so a missing or lagging role row can never
// leave a subscriber locked out.
export const isPremiumFromSignals = (signals: PremiumSignals): boolean =>
  signals.premiumRole || signals.activeSubscription;

// Share Plus access (share links, bundles, release-form links, share stats).
// Admins always get full access.
export const isShareEntitledFromSignals = (signals: PremiumSignals): boolean =>
  isPremiumFromSignals(signals) || signals.adminRole;
