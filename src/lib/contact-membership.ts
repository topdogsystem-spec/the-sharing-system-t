// Whether a saved contact is also a Sharing System member — and whether that
// member has Share Plus.
//
// A contact is a prospect the member typed in by hand, but plenty of them are
// also people with an account on the site: a field rep, another rep, a customer
// who signed up. The only reliable link between the two records is the email
// address, so the contact manager matches a contact's email against the member
// directory (see ./member-directory.server).
//
// Everything here is plain data and pure functions so the server data layer and
// the React components can both import it.

import { isShareEntitledFromSignals } from "./premium-entitlement";

export type ContactMembership = {
  /** The contact's email belongs to a Sharing System member account. */
  isMember: boolean;
  /** That member holds Share Plus (paid, promoted, or an admin). */
  isSharePlus: boolean;
};

/** A contact whose email matches nobody — the common case. */
export const NOT_A_MEMBER: ContactMembership = {
  isMember: false,
  isSharePlus: false,
};

/** Emails match case-insensitively, ignoring surrounding spaces. */
export function normalizeMemberEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

/** One member account: their id and the email they signed up with. */
export type MemberDirectoryRow = { userId: string; email: string };

/** The three signals the Share Plus rule reads, as sets of member ids. */
export type MemberAccessSignals = {
  /** Holds the 'premium' role (paid, or the 30-day promotion). */
  premiumRole: Iterable<string>;
  /** Holds the 'admin' or 'super_admin' role. */
  adminRole: Iterable<string>;
  /** Has a live billing record (see ./subscription-status). */
  activeSubscription: Iterable<string>;
};

/**
 * The member ids that hold Share Plus, decided by the app's own entitlement
 * rule (./premium-entitlement) so the badge can never disagree with what the
 * member actually gets when they sign in.
 */
export function sharePlusMemberIds(signals: MemberAccessSignals): Set<string> {
  const premiumRole = new Set(signals.premiumRole);
  const adminRole = new Set(signals.adminRole);
  const activeSubscription = new Set(signals.activeSubscription);

  const candidates = new Set<string>([
    ...premiumRole,
    ...adminRole,
    ...activeSubscription,
  ]);

  const sharePlus = new Set<string>();
  for (const userId of candidates) {
    if (
      isShareEntitledFromSignals({
        premiumRole: premiumRole.has(userId),
        adminRole: adminRole.has(userId),
        activeSubscription: activeSubscription.has(userId),
      })
    ) {
      sharePlus.add(userId);
    }
  }
  return sharePlus;
}

/**
 * email -> membership, built from the member directory plus the set of member
 * ids that hold Share Plus. A blank email never matches anything.
 */
export function buildMembershipIndex(
  directory: MemberDirectoryRow[],
  sharePlusUserIds: Iterable<string>,
): Map<string, ContactMembership> {
  const sharePlus = new Set(sharePlusUserIds);
  const index = new Map<string, ContactMembership>();
  for (const row of directory) {
    const email = normalizeMemberEmail(row.email);
    if (!email) continue;
    index.set(email, {
      isMember: true,
      isSharePlus: sharePlus.has(row.userId),
    });
  }
  return index;
}

/** The membership of one contact, looked up by their email address. */
export function membershipForEmail(
  index: Map<string, ContactMembership>,
  email: string | null | undefined,
): ContactMembership {
  const key = normalizeMemberEmail(email);
  if (!key) return NOT_A_MEMBER;
  return index.get(key) ?? NOT_A_MEMBER;
}
