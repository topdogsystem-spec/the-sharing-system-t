/**
 * Copy text to the clipboard.
 *
 * Prefers the async Clipboard API and falls back to a hidden textarea +
 * `execCommand("copy")` for browsers/contexts where the async API is
 * unavailable or blocked — notably when the "user gesture" window expired
 * while awaiting a server round-trip (minting a share link).
 *
 * Callers that need the gesture window should invoke this synchronously from
 * the click handler, before any `await`.
 *
 * Returns true only when the text actually reached the clipboard, so callers
 * can tell the user to copy manually instead of silently leaving stale
 * clipboard contents behind.
 */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path below.
  }

  try {
    if (typeof document === "undefined") return false;
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-9999px";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
};
