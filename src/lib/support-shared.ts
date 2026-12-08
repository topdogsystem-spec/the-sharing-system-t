// Client-safe shared constants for the support portal.
// Kept separate from *.server.ts so it can be imported by components.

// Curated palette of chat-bubble colors. Stored as the raw hex string in
// profiles.chat_color. Empty value means "use the default muted bubble".
export const CHAT_COLOR_PALETTE: { label: string; value: string }[] = [
  { label: "Default", value: "" },
  { label: "Sky Blue", value: "#0ea5e9" },
  { label: "Indigo", value: "#6366f1" },
  { label: "Violet", value: "#8b5cf6" },
  { label: "Emerald", value: "#10b981" },
  { label: "Teal", value: "#14b8a6" },
  { label: "Amber", value: "#f59e0b" },
  { label: "Rose", value: "#f43f5e" },
  { label: "Crimson", value: "#dc2626" },
  { label: "Orange", value: "#f97316" },
  { label: "Cyan", value: "#06b6d4" },
  { label: "Lime", value: "#65a30d" },
  { label: "Fuchsia", value: "#c026d3" },
  { label: "Slate", value: "#475569" },
];

// Categories for the Contact Us / support ticket form. Stored as the raw
// string in support_tickets.category.
export const SUPPORT_CATEGORIES: { label: string; value: string }[] = [
  { label: "Tech Support", value: "tech_support" },
  { label: "My Account", value: "my_account" },
  { label: "Suggestions", value: "suggestions" },
  { label: "Calculator", value: "calculator" },
  { label: "General", value: "general" },
];

export const SUPPORT_CATEGORY_LABELS: Record<string, string> =
  Object.fromEntries(SUPPORT_CATEGORIES.map((c) => [c.value, c.label]));

export function categoryLabel(value: string | null | undefined): string {
  if (!value) return "General";
  return SUPPORT_CATEGORY_LABELS[value] ?? value;
}
