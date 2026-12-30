// Server-only data layer for the member contact manager.
//
// Reads a member's own contacts, the share links attributed to each contact,
// and the engagement events behind those links, then rolls it up into one
// `ContactWithStats` per contact. Every query is scoped to the calling member's
// user_id — this module is only reached from server functions that have already
// verified the caller with requireSupabaseAuth.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { findVideoName } from "@/components/videoCategories";
import { findLibraryPage } from "./library-pages";
import { matchContactIdByName, splitContactName } from "./contact-matching";
import { scoreContact } from "./contact-scoring";
import { loadOrdersByContact } from "./contact-orders.server";
import { loadCalculatorPlansByContact } from "./contact-calculator.server";
import { loadMembershipIndex } from "./member-directory.server";
import { membershipForContact } from "./contact-membership";
import type {
  ContactActivityItem,
  ContactActivityKind,
  ContactRecord,
  ContactStats,
  ContactVideoStat,
  ContactWithStats,
} from "./contact-types";

type ContactRow = {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  notes: string | null;
  /** The prospect's Life's Abundance rep ID, when they are one of our reps. */
  rep_id: string | null;
  is_client: boolean | null;
  is_field_rep: boolean | null;
  client_id: string | null;
  first_order_date: string | null;
  last_order_date: string | null;
  total_orders: number | null;
  autoship: boolean | null;
  created_at: string;
  updated_at: string;
};

type TokenRow = {
  token: string;
  contact_id: string | null;
  youtube_id: string;
  title: string | null;
  purchased: boolean;
  created_at: string;
};

type BundleRow = {
  token: string;
  contact_id: string | null;
  video_ids: string[];
  /** Pages from the Pages library (the calculator today) in this bundle. */
  page_ids: string[];
  title: string | null;
  purchased: boolean;
  created_at: string;
};

type EventRow = {
  share_token: string | null;
  event_type: string;
  visitor_id: string | null;
  youtube_id: string | null;
  watch_pct: number | null;
  occurred_at: string;
};

type ActivityRow = {
  id: string;
  contact_id: string;
  kind: string;
  title: string | null;
  share_token: string | null;
  occurred_at: string;
};

const CONTACT_COLUMNS =
  "id, first_name, last_name, email, phone, address_line1, address_line2, city, state, postal_code, notes, rep_id, is_client, is_field_rep, client_id, first_order_date, last_order_date, total_orders, autoship, created_at, updated_at";

/** A Postgres `date` arrives as "YYYY-MM-DD"; keep only that part. */
const dateOnly = (value: string | null): string | null =>
  value ? value.slice(0, 10) : null;

export function mapContactRow(row: ContactRow): ContactRecord {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name ?? "",
    email: row.email,
    phone: row.phone,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    notes: row.notes,
    repId: row.rep_id,
    isClient: row.is_client ?? false,
    isFieldRep: row.is_field_rep ?? false,
    clientId: row.client_id,
    firstOrderDate: dateOnly(row.first_order_date),
    lastOrderDate: dateOnly(row.last_order_date),
    totalOrders: row.total_orders,
    autoship: row.autoship,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
const EMPTY_STATS: ContactStats = {
  linksSent: 0,
  pageViews: 0,
  buyClicks: 0,
  learnMoreClicks: 0,
  completions: 0,
  uniqueVisitors: 0,
  purchased: false,
  lastActivityAt: null,
};

/** Engagement for one video inside a single share link. */
type VideoAgg = {
  views: number;
  buy: number;
  learn: number;
  completions: number;
  watchPcts: number[];
};

/** Engagement for one share link (a single video page or a bundle). */
type TokenAgg = {
  views: number;
  buy: number;
  learn: number;
  completions: number;
  visitors: Set<string>;
  watchPcts: number[];
  last: string | null;
  byVideo: Map<string, VideoAgg>;
};

const emptyVideoAgg = (): VideoAgg => ({
  views: 0,
  buy: 0,
  learn: 0,
  completions: 0,
  watchPcts: [],
});

const emptyTokenAgg = (): TokenAgg => ({
  views: 0,
  buy: 0,
  learn: 0,
  completions: 0,
  visitors: new Set<string>(),
  watchPcts: [],
  last: null,
  byVideo: new Map<string, VideoAgg>(),
});

/** Highest watch progress reached, as a 0-100 percentage. */
const watchedPctOf = (pcts: number[]): number =>
  pcts.length > 0 ? Math.round(Math.max(...pcts) * 100) : 0;

/** One breakdown row per video on the page, in the order they were bundled. */
function breakdownFor(
  agg: TokenAgg | undefined,
  videoIds: string[],
): ContactVideoStat[] {
  return videoIds.map((id) => {
    const v = agg?.byVideo.get(id);
    return {
      youtubeId: id,
      videoName: findVideoName(id),
      views: v?.views ?? 0,
      buyClicks: v?.buy ?? 0,
      learnMoreClicks: v?.learn ?? 0,
      completions: v?.completions ?? 0,
      watchedPct: watchedPctOf(v?.watchPcts ?? []),
    };
  });
}

/**
 * Read every engagement event for a member, paging past the Data API's default
 * 1000-row response cap so a busy member's older events are not silently
 * dropped from their contact stats.
 */
async function fetchAllEvents(userId: string): Promise<EventRow[]> {
  const PAGE = 1000;
  const MAX_PAGES = 20;
  const rows: EventRow[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await supabaseAdmin
      .from("share_page_events")
      .select(
        "share_token, event_type, visitor_id, youtube_id, watch_pct, occurred_at",
      )
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) break;
    const batch = (data ?? []) as EventRow[];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return rows;
}

const laterOf = (a: string | null, b: string | null): string | null => {
  if (!a) return b;
  if (!b) return a;
  return new Date(b).getTime() > new Date(a).getTime() ? b : a;
};

/** Everything the contact manager screen needs, in one round trip. */
export async function loadContactManagerData(
  userId: string,
): Promise<ContactWithStats[]> {
  const [
    contactsRes,
    tokensRes,
    bundlesRes,
    activityRes,
    ordersByContact,
    calculatorByContact,
    events,
    membershipIndex,
  ] = await Promise.all([
    supabaseAdmin
      .from("contacts")
      .select(CONTACT_COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("share_tokens")
      .select("token, contact_id, youtube_id, title, purchased, created_at")
      .eq("user_id", userId)
      .not("contact_id", "is", null),
    supabaseAdmin
      .from("share_bundles")
      .select(
        "token, contact_id, video_ids, page_ids, title, purchased, created_at",
      )
      .eq("user_id", userId)
      .not("contact_id", "is", null),
    supabaseAdmin
      .from("contact_activity")
      .select("id, contact_id, kind, title, share_token, occurred_at")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false }),
    loadOrdersByContact(userId),
    loadCalculatorPlansByContact(userId),
    fetchAllEvents(userId),
    // Who among the members is a Sharing System member, and who has Share Plus.
    loadMembershipIndex(),
  ]);

  const contactRows = (contactsRes.data ?? []) as ContactRow[];
  const tokens = (tokensRes.data ?? []) as TokenRow[];
  const bundles = (bundlesRes.data ?? []) as BundleRow[];
  const activity = (activityRes.data ?? []) as ActivityRow[];
  // token -> per-link engagement (and per-video inside it), so each contact's
  // stats are the sum of the links actually attributed to them.
  const byToken = new Map<string, TokenAgg>();
  for (const e of events) {
    if (!e.share_token) continue;
    const agg = byToken.get(e.share_token) ?? emptyTokenAgg();
    const pct =
      typeof e.watch_pct === "number" && e.watch_pct > 0 ? e.watch_pct : 1;
    if (e.event_type === "view") agg.views += 1;
    else if (e.event_type === "buy_click") agg.buy += 1;
    else if (e.event_type === "learn_more") agg.learn += 1;
    else if (e.event_type === "completion") {
      agg.completions += 1;
      agg.watchPcts.push(pct);
    }
    if (e.visitor_id) agg.visitors.add(e.visitor_id);
    agg.last = laterOf(agg.last, e.occurred_at);

    // Per-video breakdown — views, clicks and completions all carry a
    // youtube_id, so every video on a bundle gets its own counts.
    if (e.youtube_id) {
      const v = agg.byVideo.get(e.youtube_id) ?? emptyVideoAgg();
      if (e.event_type === "view") v.views += 1;
      else if (e.event_type === "buy_click") v.buy += 1;
      else if (e.event_type === "learn_more") v.learn += 1;
      else if (e.event_type === "completion") {
        v.completions += 1;
        v.watchPcts.push(pct);
      }
      agg.byVideo.set(e.youtube_id, v);
    }
    byToken.set(e.share_token, agg);
  }

  const historyByContact = new Map<string, ContactActivityItem[]>();
  const pushHistory = (contactId: string, item: ContactActivityItem) => {
    const list = historyByContact.get(contactId) ?? [];
    list.push(item);
    historyByContact.set(contactId, list);
  };

  for (const t of tokens) {
    if (!t.contact_id) continue;
    const agg = byToken.get(t.token);
    pushHistory(t.contact_id, {
      id: `video-${t.token}`,
      kind: "video",
      title: t.title ?? findVideoName(t.youtube_id),
      shareToken: t.token,
      pageType: "video",
      youtubeId: t.youtube_id,
      pageIds: [],
      purchased: t.purchased ?? false,
      views: agg?.views ?? 0,
      buyClicks: agg?.buy ?? 0,
      learnMoreClicks: agg?.learn ?? 0,
      completions: agg?.completions ?? 0,
      watchedPct: watchedPctOf(agg?.watchPcts ?? []),
      videoBreakdown: breakdownFor(agg, [t.youtube_id]),
      occurredAt: t.created_at,
    });
  }
  for (const b of bundles) {
    if (!b.contact_id) continue;
    const ids = b.video_ids ?? [];
    const pageIds = b.page_ids ?? [];
    const first = ids[0];
    const agg = byToken.get(b.token);
    // A bundle can carry videos, pages, or both — name it after whichever it
    // actually holds so a calculator-only send never reads "Video bundle".
    const pageNames = pageIds
      .map((id) => findLibraryPage(id)?.title)
      .filter(Boolean)
      .join(" + ");
    pushHistory(b.contact_id, {
      id: `bundle-${b.token}`,
      kind: "bundle",
      title:
        b.title ?? (first ? findVideoName(first) : pageNames || "Shared page"),
      shareToken: b.token,
      pageType: "bundle",
      youtubeId: first ?? null,
      pageIds,
      purchased: b.purchased ?? false,
      views: agg?.views ?? 0,
      buyClicks: agg?.buy ?? 0,
      learnMoreClicks: agg?.learn ?? 0,
      completions: agg?.completions ?? 0,
      watchedPct: watchedPctOf(agg?.watchPcts ?? []),
      videoBreakdown: breakdownFor(agg, ids),
      occurredAt: b.created_at,
    });
  }
  for (const a of activity) {
    pushHistory(a.contact_id, {
      id: `activity-${a.id}`,
      kind: (a.kind as ContactActivityKind) ?? "other",
      title: a.title,
      shareToken: a.share_token,
      pageType: null,
      youtubeId: null,
      pageIds: [],
      purchased: false,
      views: 0,
      buyClicks: 0,
      learnMoreClicks: 0,
      completions: 0,
      watchedPct: 0,
      videoBreakdown: [],
      occurredAt: a.occurred_at,
    });
  }

  return contactRows.map((row) => {
    const contact = mapContactRow(row);
    const stats: ContactStats = { ...EMPTY_STATS, purchased: false };
    let lastActivityAt: string | null = null;

    const ownTokens = [
      ...tokens.filter((t) => t.contact_id === contact.id).map((t) => t.token),
      ...bundles.filter((b) => b.contact_id === contact.id).map((b) => b.token),
    ];
    for (const token of ownTokens) {
      const agg = byToken.get(token);
      if (!agg) continue;
      stats.pageViews += agg.views;
      stats.buyClicks += agg.buy;
      stats.learnMoreClicks += agg.learn;
      stats.completions += agg.completions;
      stats.uniqueVisitors += agg.visitors.size;
      lastActivityAt = laterOf(lastActivityAt, agg.last);
    }
    stats.linksSent = ownTokens.length;
    stats.purchased =
      tokens.some((t) => t.contact_id === contact.id && t.purchased) ||
      bundles.some((b) => b.contact_id === contact.id && b.purchased);

    const history = (historyByContact.get(contact.id) ?? []).sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
    );
    // A send with no engagement yet still counts as the last touch.
    for (const item of history) {
      lastActivityAt = laterOf(lastActivityAt, item.occurredAt);
    }
    stats.lastActivityAt = lastActivityAt;

    const { score, tier } = scoreContact({ ...stats });
    return {
      ...contact,
      stats,
      score,
      tier,
      history,
      orders: ordersByContact.get(contact.id) ?? [],
      calculator: calculatorByContact.get(contact.id) ?? null,
      // A contact whose email — or rep ID — matches a member account is flagged
      // as a member, and as Share Plus when that member has it.
      membership: membershipForContact(membershipIndex, contact),
    };
  });
}

export type ContactInput = {
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  notes?: string | null;
  /** The prospect's Life's Abundance rep ID, when they are one of our reps. */
  repId?: string | null;
  /** Status flags — omitted means "leave whatever is stored". */
  isClient?: boolean;
  isFieldRep?: boolean;
};

const blankToNull = (value?: string | null): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
};

/** The writable columns of one contact; the status flags are optional. */
type ContactRowPatch = {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  notes: string | null;
  rep_id: string | null;
  is_client?: boolean;
  is_field_rep?: boolean;
};

function toRow(input: ContactInput): ContactRowPatch {
  const row: ContactRowPatch = {
    first_name: input.firstName.trim(),
    last_name: (input.lastName ?? "").trim(),
    email: blankToNull(input.email),
    phone: blankToNull(input.phone),
    address_line1: blankToNull(input.addressLine1),
    address_line2: blankToNull(input.addressLine2),
    city: blankToNull(input.city),
    state: blankToNull(input.state),
    postal_code: blankToNull(input.postalCode),
    notes: blankToNull(input.notes),
    rep_id: blankToNull(input.repId),
  };
  // Only touch the status flags when the caller actually sent them, so an
  // ordinary details edit never clears a client / field rep mark.
  if (typeof input.isClient === "boolean") row.is_client = input.isClient;
  if (typeof input.isFieldRep === "boolean")
    row.is_field_rep = input.isFieldRep;
  return row;
}

const DUPLICATE_EMAIL = "duplicate_email";

export async function insertContact(
  userId: string,
  input: ContactInput,
): Promise<{ contact: ContactRecord | null; error: string | null }> {
  const { data, error } = await supabaseAdmin
    .from("contacts")
    .insert({ ...toRow(input), user_id: userId })
    .select(CONTACT_COLUMNS)
    .single();
  if (error) {
    // 23505 = unique violation on the per-member email index.
    return {
      contact: null,
      error: error.code === "23505" ? DUPLICATE_EMAIL : error.message,
    };
  }
  return { contact: mapContactRow(data as ContactRow), error: null };
}

export async function updateContactById(
  userId: string,
  contactId: string,
  input: ContactInput,
): Promise<{ contact: ContactRecord | null; error: string | null }> {
  const { data, error } = await supabaseAdmin
    .from("contacts")
    .update(toRow(input))
    .eq("id", contactId)
    .eq("user_id", userId)
    .select(CONTACT_COLUMNS)
    .maybeSingle();
  if (error) {
    return {
      contact: null,
      error: error.code === "23505" ? DUPLICATE_EMAIL : error.message,
    };
  }
  if (!data) return { contact: null, error: "not_found" };
  return { contact: mapContactRow(data as ContactRow), error: null };
}

export async function deleteContactById(
  userId: string,
  contactId: string,
): Promise<{ ok: boolean }> {
  const { error } = await supabaseAdmin
    .from("contacts")
    .delete()
    .eq("id", contactId)
    .eq("user_id", userId);
  return { ok: !error };
}

/**
 * Flip a contact's Client / Field Rep status. Separate from the details form so
 * the badge can change with one click, without saving the whole card.
 */
export async function setContactStatusById(
  userId: string,
  contactId: string,
  flags: { isClient?: boolean; isFieldRep?: boolean },
): Promise<{ contact: ContactRecord | null; error: string | null }> {
  const patch: { is_client?: boolean; is_field_rep?: boolean } = {};
  if (typeof flags.isClient === "boolean") patch.is_client = flags.isClient;
  if (typeof flags.isFieldRep === "boolean")
    patch.is_field_rep = flags.isFieldRep;
  if (Object.keys(patch).length === 0) {
    return { contact: null, error: "no_changes" };
  }
  const { data, error } = await supabaseAdmin
    .from("contacts")
    .update(patch)
    .eq("id", contactId)
    .eq("user_id", userId)
    .select(CONTACT_COLUMNS)
    .maybeSingle();
  if (error) return { contact: null, error: error.message };
  if (!data) return { contact: null, error: "not_found" };
  return { contact: mapContactRow(data as ContactRow), error: null };
}

/**
 * The contact a share is being built for: id + display name. Used by the
 * library to prefill the recipient name and stamp the minted link.
 */
export async function getContactShareTarget(
  userId: string,
  contactId: string,
): Promise<{ id: string; name: string } | null> {
  const { data } = await supabaseAdmin
    .from("contacts")
    .select("id, first_name, last_name")
    .eq("id", contactId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return null;
  const row = data as {
    id: string;
    first_name: string;
    last_name: string | null;
  };
  const name = [row.first_name, row.last_name].filter(Boolean).join(" ").trim();
  return { id: row.id, name };
}

/**
 * Confirm a contact belongs to the caller before a share link is stamped with
 * it. Returns the contact's display name, or null when it is not theirs.
 */
export async function contactNameForOwner(
  userId: string,
  contactId: string,
): Promise<string | null> {
  const target = await getContactShareTarget(userId, contactId);
  return target?.name ?? null;
}

type NameRow = { id: string; first_name: string; last_name: string | null };

/**
 * Turn a name into one of the member's contacts.
 *
 * Called only after the member explicitly answers "yes" to "Add this person to
 * your contacts?" at the end of the share dialog — a name typed into the share
 * footer is no longer enough on its own, so a one-off send never lands in the
 * Contact Manager (and in its Videos Sent list) uninvited. We match an existing
 * contact by full name, then by a unique first name, and otherwise save a new
 * name-only contact. Returns the contact id, or null when the name is blank or
 * the write fails.
 */
export async function resolveOrCreateContactByName(
  userId: string,
  rawName: string,
): Promise<string | null> {
  const name = rawName.trim().replace(/\s+/g, " ");
  if (!name) return null;

  const { data } = await supabaseAdmin
    .from("contacts")
    .select("id, first_name, last_name")
    .eq("user_id", userId);
  const rows = (data ?? []) as NameRow[];

  const matched = matchContactIdByName(rows, name);
  if (matched) return matched;

  const { first, last } = splitContactName(name);
  const { data: created, error } = await supabaseAdmin
    .from("contacts")
    .insert({ user_id: userId, first_name: first, last_name: last })
    .select("id")
    .single();
  if (error || !created) return null;
  return (created as { id: string }).id;
}

/**
 * Attribute a share link — a single video or a bundle — to one of the member's
 * contacts, saving the contact from the typed name when it is new.
 *
 * This is the "yes" answer to the share dialog's last question, and the only
 * path that puts a send in both places: the Contact Manager (via contact_id)
 * and Videos Sent (via `tracked`). Saying "no" marks the link untracked
 * instead (markShareUntracked), so it appears in neither.
 */
export async function attachShareToContact(
  userId: string,
  token: string,
  pageType: "video" | "bundle",
  rawName: string,
): Promise<{ ok: boolean; contactId: string | null }> {
  const name = rawName.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, contactId: null };

  const contactId = await resolveOrCreateContactByName(userId, name);
  if (!contactId) return { ok: false, contactId: null };

  const table = pageType === "video" ? "share_tokens" : "share_bundles";
  const { error } = await supabaseAdmin
    .from(table)
    // `tracked` back to true: the same generic link can be reused for the next
    // recipient, and a "yes" here must always put it back on Videos Sent.
    .update({ contact_id: contactId, recipient_name: name, tracked: true })
    .eq("token", token)
    .eq("user_id", userId);
  if (error) return { ok: false, contactId: null };
  return { ok: true, contactId };
}
