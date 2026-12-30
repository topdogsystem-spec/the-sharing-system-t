/**
 * Whether the share dialog should end by asking "Add this person to your
 * contacts?".
 *
 * A link that is already tied to a saved contact — the member opened the
 * library from that contact's Share button, or shared a calculator from the
 * Contact Manager — has nobody new to save, so it asks nothing. Every other
 * share asks, and the dialog's own name field is the only place the recipient's
 * name is entered: the footer no longer asks for it as well.
 *
 * Kept pure and client-safe so the rule is testable on its own.
 */
export type ShareContactPromptInput = {
  /** Set when the link is already attributed to one of the member's contacts. */
  contactId?: string | null;
};

export type ShareContactPrompt = { name: string };

export function shareContactPromptFor(
  input: ShareContactPromptInput,
): ShareContactPrompt | null {
  if (input.contactId) return null;
  return { name: "" };
}
