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
