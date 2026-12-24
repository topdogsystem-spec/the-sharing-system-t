// Ordering for the member contact manager's sort box.
//
// Pure and dependency-free so the ordering rules can be unit tested. The two
// group sorts ("Clients first" / "Field reps first") lead with exactly the
// contacts carrying that status — a field rep is not a client, and a client is
// not a field rep — then fall back to the same heat order as "Hottest first".

import {
  badgeTierFor,
  contactFullName,
  type ContactWithStats,
} from "./contact-types";

export type ContactSortMode = "hot" | "client" | "rep" | "recent" | "name";

/** When the contact was last touched: engagement, or the save that made them. */
const lastTouch = (contact: ContactWithStats) =>
  new Date(contact.stats.lastActivityAt ?? contact.createdAt).getTime();

/** Hottest first, ties broken by who was touched most recently. */
const byHeat = (a: ContactWithStats, b: ContactWithStats) =>
  b.score - a.score || lastTouch(b) - lastTouch(a);

/**
 * True when the contact belongs to the group a group sort leads with.
 * Always false for the plain sorts, which have no group.
 */
export function isInSortGroup(
  contact: ContactWithStats,
  mode: ContactSortMode,
): boolean {
  if (mode === "client") return badgeTierFor(contact) === "client";
  if (mode === "rep") return badgeTierFor(contact) === "rep";
  return false;
}

/** Heading shown above the leading group, or null for the plain sorts. */
export const SORT_GROUP_LABELS: Partial<Record<ContactSortMode, string>> = {
  client: "Clients",
  rep: "Field reps",
};

/** How the list reads when a group sort leads with nobody. */
export const SORT_GROUP_EMPTY: Partial<Record<ContactSortMode, string>> = {
  client: "No clients yet — mark a contact as Client on their card.",
  rep: "No field reps yet — mark a contact as Field Rep on their card.",
};

export function sortContacts(
  list: ContactWithStats[],
  mode: ContactSortMode,
): ContactWithStats[] {
  const sorted = [...list];
  switch (mode) {
    case "client":
    case "rep":
      // The group leads; everyone else keeps the heat order behind it.
      sorted.sort(
        (a, b) =>
          Number(isInSortGroup(b, mode)) - Number(isInSortGroup(a, mode)) ||
          byHeat(a, b),
      );
      break;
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
