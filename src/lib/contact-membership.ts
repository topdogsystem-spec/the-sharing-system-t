// Whether a saved contact is also a Sharing System member — and whether that
// member has Share Plus.
//
// A contact is a prospect the member typed in by hand, but plenty of them are
// also people with an account on the site: a field rep, another rep, a customer
// who signed up. Two things link the records, and either one is enough:
//
//   - the email address the member signed up with, and
//   - their Life's Abundance rep ID (profiles.affiliate_id), which a member
//     types onto the contact when the prospect is one of our own reps.
//
// Everything here is plain data and pure functions so the server data layer and
// the React components can both import it.

import { isShareEntitledFromSignals } from "./premium-entitlement";

export type ContactMembership = {
  /** The contact matches a Sharing System member account. */
  isMember: boolean;
  /** That member holds Share Plus (paid, promoted, or an admin). */
  isSharePlus: boolean;
};

/** A contact that matches nobody — the common case. */
export const NOT_A_MEMBER: ContactMembership = {
  isMember: false,
  isSharePlus: false,
};

/** Emails match case-insensitively, ignoring surrounding spaces. */
export function normalizeMemberEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

/**
 * Rep IDs match regardless of case, spaces or dashes, so "12-34567" typed by
 * one member finds the member whose profile holds "1234567".
 */
export function normalizeMemberRepId(repId: string | null | undefined): string {
  return (repId ?? "").replace(/[\s-]+/g, "").toUpperCase();
}

/** One member account: their id, the email they signed up with, their rep ID. */
export type MemberDirectoryRow = {
  userId: string;
  email: string | null;
  repId: string | null;
};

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

/** Lookups by the two things a contact can be matched on. */
export type MembershipIndex = {
  byEmail: Map<string, ContactMembership>;
  byRepId: Map<string, ContactMembership>;
};

/** Keep the stronger answer when two member rows land on the same key. */
function put(
  map: Map<string, ContactMembership>,
  key: string,
  value: ContactMembership,
): void {
  if (!key) return;
  const existing = map.get(key);
  if (existing?.isSharePlus) return;
  map.set(key, value);
}

/**
 * The membership index, built from the member directory plus the set of member
 * ids that hold Share Plus. Blank emails and rep IDs never match anything.
 */
export function buildMembershipIndex(
  directory: MemberDirectoryRow[],
  sharePlusUserIds: Iterable<string>,
): MembershipIndex {
  const sharePlus = new Set(sharePlusUserIds);
  const index: MembershipIndex = {
    byEmail: new Map(),
    byRepId: new Map(),
  };
  for (const row of directory) {
    const membership: ContactMembership = {
      isMember: true,
      isSharePlus: sharePlus.has(row.userId),
    };
    put(index.byEmail, normalizeMemberEmail(row.email), membership);
    put(index.byRepId, normalizeMemberRepId(row.repId), membership);
  }
  return index;
}

/**
 * The membership of one contact: their email address first, then the rep ID
 * typed onto the contact. Either match is enough.
 */
export function membershipForContact(
  index: MembershipIndex,
  contact: { email?: string | null; repId?: string | null },
): ContactMembership {
  const email = normalizeMemberEmail(contact.email);
  if (email) {
    const byEmail = index.byEmail.get(email);
    if (byEmail) return byEmail;
  }
  const repId = normalizeMemberRepId(contact.repId);
  if (repId) {
    const byRepId = index.byRepId.get(repId);
    if (byRepId) return byRepId;
  }
  return NOT_A_MEMBER;
}
