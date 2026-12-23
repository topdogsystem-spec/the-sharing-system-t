/**
 * Phone number helpers — standardize to 10-digit dashed format (555-123-4567).
 */

/** Strip a phone input down to its digits (keep a leading + if present). */
export function normalizePhone(input: string | null | undefined): string {
  if (!input) return "";
  const trimmed = input.trim();
  if (!trimmed) return "";
  // Preserve a leading country code (e.g. +1) for tel: links.
  if (trimmed.startsWith("+")) {
    const digits = trimmed.replace(/[^\d]/g, "");
    return `+${digits}`;
  }
  const digits = trimmed.replace(/[^\d]/g, "");
  // Strip a leading US country code "1" when followed by a full 10-digit number.
  if (digits.length === 11 && digits.startsWith("1")) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Format any phone-ish string as a 10-digit dashed US number: 555-123-4567.
 * Returns the original string if it doesn't look like a 10-digit US number
 * (so international numbers stay readable). Falls back to "" for empty input.
 */
export function formatPhone(input: string | null | undefined): string {
  if (!input) return "";
  const digits = input.replace(/[^\d]/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  // Not a clean 10-digit US number — return the original so it stays readable.
  return input.trim();
}

/**
 * Format a phone number while it is being typed, so the dashes appear on their
 * own: typing 5551234567 shows 555-123-4567.
 *
 * Only the digits are kept, so a pasted "(555) 123-4567" or "555.123.4567"
 * lands in the same dashed shape, and a pasted number that still carries its
 * US country code (1-555-123-4567) drops the leading 1. Backspacing over a
 * dash simply drops the digit before it. A leading "+" means an international
 * number, which is left exactly as typed.
 */
export function formatPhoneInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+")) return trimmed;

  let digits = trimmed.replace(/[^\d]/g, "");
  // A pasted US number often arrives with its country code: drop it.
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  digits = digits.slice(0, 10);

  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}
