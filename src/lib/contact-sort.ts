// Ordering for the member contact manager's sort box.
//
// Pure and dependency-free so the ordering rules can be unit tested. The
// Contact Type filter picks who is in the list; these modes only decide the
// order of whoever is left.

import { contactFullName, type ContactWithStats } from "./contact-types";

export type ContactSortMode = "hot" | "recent" | "name";

/** When the contact was last touched: engagement, or the save that made them. */
const lastTouch = (contact: ContactWithStats) =>
  new Date(contact.stats.lastActivityAt ?? contact.createdAt).getTime();

/** Hottest first, ties broken by who was touched most recently. */
const byHeat = (a: ContactWithStats, b: ContactWithStats) =>
  b.score - a.score || lastTouch(b) - lastTouch(a);

export function sortContacts(
  list: ContactWithStats[],
  mode: ContactSortMode,
): ContactWithStats[] {
  const sorted = [...list];
  switch (mode) {
    case "recent":
      sorted.sort((a, b) => lastTouch(b) - lastTouch(a));
      break;
    case "name":
      sorted.sort((a, b) =>
        contactFullName(a).localeCompare(contactFullName(b)),
      );
      break;
    default:
      sorted.sort(byHeat);
  }
  return sorted;
}
