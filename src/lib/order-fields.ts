// Pure helpers for the Orders tab of the member contact manager.
//
// Everything here is plain data in / plain data out so the panel, the server
// validator and the tests all agree on the same rules:
//   - a Client ID # is up to eight digits, nothing else;
//   - a last order date cannot sit in the future;
//   - the average order frequency and the projected next order come from the
//     first order date, the last order date and the number of orders.

/** How many digits a Life's Abundance Client ID # holds. */
export const CLIENT_ID_DIGITS = 8;

/** Keep only digits, capped at eight, so the field can never hold junk. */
export function sanitizeClientId(value: string): string {
  return value.replace(/\D/g, "").slice(0, CLIENT_ID_DIGITS);
}

const DAY_MS = 86_400_000;

/** Parse "YYYY-MM-DD" as UTC midnight, so day math never crosses a DST edge. */
export function parseIsoDay(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(ms) ? null : ms;
}

/** "YYYY-MM-DD" for a UTC-midnight timestamp. */
export function toIsoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Whole days from `fromIso` to `toIso`; positive when `toIso` is later. */
export function daysBetween(fromIso: string, toIso: string): number | null {
  const from = parseIsoDay(fromIso);
  const to = parseIsoDay(toIso);
  if (from === null || to === null) return null;
  return Math.round((to - from) / DAY_MS);
}

/**
 * True when `iso` is more than a day past `todayIso`. The one-day tolerance
 * keeps a member east of UTC from having their own today rejected as future.
 */
export function isBeyondToday(iso: string, todayIso: string): boolean {
  const days = daysBetween(todayIso, iso);
  return days !== null && days > 1;
}

/**
 * The later of two "YYYY-MM-DD" dates, ignoring blanks. ISO day strings sort
 * lexicographically, so a plain string comparison is enough. Used to keep the
 * Last order field in step with the newest order a member records.
 */
export function laterOrderDate(
  current: string | null | undefined,
  candidate: string | null | undefined,
): string {
  const a = (current ?? "").trim();
  const b = (candidate ?? "").trim();
  if (!a) return b;
  if (!b) return a;
  return b > a ? b : a;
}

/**
 * The earlier of two "YYYY-MM-DD" dates, ignoring blanks. The mirror of
 * `laterOrderDate`: it keeps the First order field in step with the oldest
 * order a member records.
 */
export function earlierOrderDate(
  current: string | null | undefined,
  candidate: string | null | undefined,
): string {
  const a = (current ?? "").trim();
  const b = (candidate ?? "").trim();
  if (!a) return b;
  if (!b) return a;
  return b < a ? b : a;
}

/**
 * One more than the recorded order count, as the field holds it.
 *
 * A blank or unreadable field counts as zero, so recording a client's first
 * order makes the field read 1 rather than leaving it empty.
 */
export function incrementOrderCount(
  current: string | null | undefined,
): string {
  const parsed = Number((current ?? "").trim());
  const base = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  return String(base + 1);
}

/** An order is "due soon" when its projected date is this many days away. */
export const ORDER_DUE_SOON_DAYS = 7;

export type UpcomingOrder = {
  /** "YYYY-MM-DD" the next order is projected for. */
  nextOrderDate: string;
  /** Whole days from today; negative once the projection has passed. */
  daysAway: number;
};

/**
 * When this client's next order is projected, and how far off it is.
 *
 * Null until the first order date, the last order date and the order count are
 * all in — the same three numbers the frequency sentence needs.
 */
export function upcomingOrder(input: {
  firstOrderDate: string | null;
  lastOrderDate: string | null;
  totalOrders: number | null;
  todayIso: string;
}): UpcomingOrder | null {
  const cadence = orderCadence(input);
  if (!cadence) return null;
  const daysAway = daysBetween(input.todayIso, cadence.nextOrderDate);
  if (daysAway === null) return null;
  return { nextOrderDate: cadence.nextOrderDate, daysAway };
}

/**
 * True when the projected order is a week or less away — including one that is
 * already overdue, which needs the nudge just as much.
 */
export function isOrderDueSoon(upcoming: UpcomingOrder | null): boolean {
  return upcoming !== null && upcoming.daysAway <= ORDER_DUE_SOON_DAYS;
}

export type OrderCadence = {
  /** Days between orders on average, rounded to the nearest whole day. */
  averageDays: number;
  /** "YYYY-MM-DD" the next order is projected for. */
  nextOrderDate: string;
};

/**
 * How often a client orders, and when the next order is due.
 *
 * The span from the first to the last order covers `totalOrders - 1` gaps, so
 * the average gap is that span divided by the gaps. One order (or none) has no
 * gap to measure, and a last date before the first is bad data — both return
 * null so the panel shows a hint instead of a made-up number.
 */
export function orderCadence(input: {
  firstOrderDate: string | null;
  lastOrderDate: string | null;
  totalOrders: number | null;
}): OrderCadence | null {
  const { firstOrderDate, lastOrderDate, totalOrders } = input;
  if (!firstOrderDate || !lastOrderDate) return null;
  if (totalOrders === null || totalOrders < 2) return null;
  const first = parseIsoDay(firstOrderDate);
  const last = parseIsoDay(lastOrderDate);
  if (first === null || last === null || last < first) return null;
  const averageDays = Math.round((last - first) / DAY_MS / (totalOrders - 1));
  return {
    averageDays,
    nextOrderDate: toIsoDay(last + averageDays * DAY_MS),
  };
}
