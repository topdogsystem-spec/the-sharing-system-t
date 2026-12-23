/**
 * Matching a name typed into the share footer ("Who are you sharing this
 * with?") to one of the member's saved contacts.
 *
 * Kept pure and client-safe so the rule is testable on its own: the server
 * data layer reads the member's contacts, asks this module which one the typed
 * name refers to, and only creates a new contact when nothing matches.
 */

export type ContactNameRow = {
  id: string;
  first_name: string;
  last_name: string | null;
};

/** "  Tony   Smith " → "tony smith" — the key used to compare names. */
export const normalizeContactName = (value: string): string =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

/** "Tony Smith" → { first: "Tony", last: "Smith" }; "Tony" → last is "". */
export function splitContactName(value: string): {
  first: string;
  last: string;
} {
  const parts = value.trim().replace(/\s+/g, " ").split(" ");
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

/**
 * The id of the contact a typed name refers to, or null when it is a new
 * prospect. A full-name match wins; a first name matches only when exactly one
 * contact has it, so two different Tonys never collapse into one.
 */
export function matchContactIdByName(
  rows: ContactNameRow[],
  rawName: string,
): string | null {
  const target = normalizeContactName(rawName);
  if (!target) return null;

  const fullMatch = rows.filter(
    (r) =>
      normalizeContactName(`${r.first_name} ${r.last_name ?? ""}`) === target,
  );
  if (fullMatch.length === 1) return fullMatch[0].id;

  const firstMatch = rows.filter(
    (r) => normalizeContactName(r.first_name) === target,
  );
  if (firstMatch.length === 1) return firstMatch[0].id;

  return null;
}
