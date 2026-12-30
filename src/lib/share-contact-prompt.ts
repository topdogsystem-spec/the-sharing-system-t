/**
 * Whether the share dialog should end by asking "Add this person to your
 * contacts?".
 *
 * A link that is already tied to a saved contact — the member opened the
 * library from that contact's Share button, or shared a calculator from the
 * Contact Manager — has nobody new to save, so it asks nothing. Every other
 * share asks, even when no name was typed into the footer yet, because the
 * dialog's own name field is where the member can type one.
 *
 * Kept pure and client-safe so the rule is testable on its own.
 */
export type ShareContactPromptInput = {
  /** Set when the link is already attributed to one of the member's contacts. */
  contactId?: string | null;
  /** The name typed into the share footer's "Who are you sharing this with?". */
  recipientName?: string | null;
};

export type ShareContactPrompt = { name: string };

export function shareContactPromptFor(
  input: ShareContactPromptInput,
): ShareContactPrompt | null {
  if (input.contactId) return null;
  // Same cleanup the server applies when it saves the name, so the prefilled
  // field already reads the way the contact will be stored.
  const name = (input.recipientName ?? "").trim().replace(/\s+/g, " ");
  return { name };
}
