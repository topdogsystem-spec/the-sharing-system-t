// The Contact Type filter that sits above the member contact manager's list.
//
// Every contact lands in exactly one bucket, using the same rule as the heat
// circle: a field rep wins over a client, and everyone else is a prospect. So
// filtering never shows the same person under two types.

import { badgeTierFor, type ContactWithStats } from "./contact-types";

export type ContactTypeFilter = "all" | "prospect" | "client" | "rep";

/** What the dropdown shows for each choice. */
export const CONTACT_TYPE_LABELS: Record<ContactTypeFilter, string> = {
  all: "All contacts",
  prospect: "Prospects",
  client: "Clients",
  rep: "Field reps",
};

/** How the list reads when the chosen type has nobody in it. */
export const CONTACT_TYPE_EMPTY: Record<ContactTypeFilter, string> = {
  all: "No contacts yet.",
  prospect: "No prospects yet.",
  client: "No clients yet — mark a contact as Client on their card.",
  rep: "No field reps yet — mark a contact as Field Rep on their card.",
};

/** True when the contact belongs to the chosen type. */
export function matchesContactType(
  contact: ContactWithStats,
  filter: ContactTypeFilter,
): boolean {
  if (filter === "all") return true;
  const badge = badgeTierFor(contact);
  if (filter === "client") return badge === "client";
  if (filter === "rep") return badge === "rep";
  return badge !== "client" && badge !== "rep";
}
