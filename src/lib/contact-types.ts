// Shared (client-safe) shapes for the member contact manager.
//
// A "contact" is one of a member's prospects. Everything here is plain data so
// both the server data layer and the React components can import it.

import type { ContactCalculatorRecord } from "./contact-calculator";
import type { ContactMembership } from "./contact-membership";
import type { DeviceKind } from "./device-kind";

export type ContactRecord = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  notes: string | null;
  /**
   * The prospect's Life's Abundance rep ID, when they are one of our own reps.
   * Used to match the contact to a member account (see ./contact-membership).
   */
  repId: string | null;
  /** The prospect bought — shown as the green CLIENT badge. */
  isClient: boolean;
  /** The prospect is a field rep — shown as the violet REP badge. */
  isFieldRep: boolean;
  // Order details the member types in by hand (the Orders tab).
  clientId: string | null;
  /** "YYYY-MM-DD", or null when not recorded. */
  firstOrderDate: string | null;
  lastOrderDate: string | null;
  totalOrders: number | null;
  /** null = not answered yet, so a fresh contact shows no Yes/No. */
  autoship: boolean | null;
  /**
   * When this contact's feeding plan was last printed — by the member from the
   * calculator, or by the prospect from a shared calculator. Null when it has
   * never been printed.
   */
  planPrintedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** One order a member recorded by hand: the date it was placed and the items. */
export type ContactOrder = {
  id: string;
  /** "YYYY-MM-DD". */
  orderDate: string;
  items: string;
  createdAt: string;
};

/** Engagement rolled up across every link ever sent to one contact. */
export type ContactStats = {
  linksSent: number;
  pageViews: number;
  buyClicks: number;
  learnMoreClicks: number;
  completions: number;
  uniqueVisitors: number;
  /**
   * Distinct visitors per device kind — what the prospect actually reads the
   * share on. Only kinds with at least one viewer appear; empty when no share
   * view has been recorded since device tracking started.
   */
  devices?: Partial<Record<DeviceKind, number>>;
  purchased: boolean;
  lastActivityAt: string | null;
};

/**
 * What was sent to a contact. `kind` is intentionally open-ended: today it is
 * "video" / "bundle", and later editions add "calculator", "feeding_plan",
 * "article", … without a schema change.
 */
export type ContactActivityKind =
  "video" | "bundle" | "calculator" | "feeding_plan" | "article" | "other";

/** Engagement for one video inside a single sent page. */
export type ContactVideoStat = {
  youtubeId: string;
  videoName: string | null;
  views: number;
  buyClicks: number;
  learnMoreClicks: number;
  completions: number;
  /** Highest watch progress reached on this video, 0-100. */
  watchedPct: number;
};

export type ContactActivityItem = {
  id: string;
  kind: ContactActivityKind;
  title: string | null;
  shareToken: string | null;
  /** "video" / "bundle" for share links; null for other page kinds. */
  pageType: "video" | "bundle" | null;
  youtubeId: string | null;
  /** Pages library ids carried by this send (the calculator, blog articles). */
  pageIds: string[];
  /**
   * Titles for the pages the server resolved by id — a blog article's title
   * lives in the database, so it travels with the send. Keyed by page id.
   */
  pageTitles?: Record<string, string>;
  purchased: boolean;
  views: number;
  buyClicks: number;
  learnMoreClicks: number;
  completions: number;
  /** Highest watch progress reached on this page, 0-100. */
  watchedPct: number;
  /** One row per video on the page (a single element for a video page). */
  videoBreakdown: ContactVideoStat[];
  occurredAt: string;
};

export type ContactTier = "hot" | "warm" | "cool" | "cold";

/**
 * What the heat circle shows: the prospect's temperature, or "client" once a
 * sale has been recorded against one of their links.
 */
export type ContactBadgeTier = ContactTier | "client" | "rep";

export type ContactWithStats = ContactRecord & {
  stats: ContactStats;
  score: number;
  tier: ContactTier;
  history: ContactActivityItem[];
  /** Hand-recorded orders, newest first. */
  orders: ContactOrder[];
  /**
   * The calculator plan on file for this prospect — the pet the member entered
   * for them, or the pet the prospect saved in a shared calculator. Absent
   * until one of those happens.
   */
  calculator?: ContactCalculatorRecord | null;
  /**
   * Whether this contact is also a Sharing System member — and whether that
   * member has Share Plus. Absent when the member directory could not be read,
   * which simply means no membership badge is shown.
   */
  membership?: ContactMembership;
};

/**
 * What the circle shows instead of a temperature word:
 *   - a field rep wins over everything (REP),
 *   - then a client (CLIENT),
 *   - otherwise the prospect's own heat tier.
 */
export function badgeTierFor(contact: {
  tier: ContactTier;
  isClient: boolean;
  isFieldRep: boolean;
}): ContactBadgeTier {
  if (contact.isFieldRep) return "rep";
  if (contact.isClient) return "client";
  return contact.tier;
}

/** "Dana Whitfield" — or just the first name when there is no last name. */
export function contactFullName(contact: {
  firstName: string;
  lastName?: string | null;
}): string {
  const last = (contact.lastName ?? "").trim();
  return last
    ? `${contact.firstName.trim()} ${last}`
    : contact.firstName.trim();
}

/** Up to two initials for the avatar chip. */
export function contactInitials(contact: {
  firstName: string;
  lastName?: string | null;
}): string {
  const first = contact.firstName.trim().charAt(0);
  const last = (contact.lastName ?? "").trim().charAt(0);
  return `${first}${last}`.toUpperCase() || "?";
}

/** Mailing address as display lines, skipping anything blank. */
export function contactAddressLines(contact: ContactRecord): string[] {
  const lines: string[] = [];
  if (contact.addressLine1) lines.push(contact.addressLine1);
  if (contact.addressLine2) lines.push(contact.addressLine2);
  const cityLine = [contact.city, contact.state].filter(Boolean).join(", ");
  const withZip = [cityLine, contact.postalCode].filter(Boolean).join(" ");
  if (withZip) lines.push(withZip);
  return lines;
}

/** Human label for a send-history row. */
export const CONTACT_ACTIVITY_LABELS: Record<ContactActivityKind, string> = {
  video: "Video page",
  bundle: "Video bundle",
  calculator: "Calculator page",
  feeding_plan: "Feeding plan",
  article: "Article",
  other: "Shared page",
};
