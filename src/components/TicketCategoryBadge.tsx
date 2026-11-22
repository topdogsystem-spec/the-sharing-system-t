// Shared category badge for support tickets. Used by the admin Support Portal
// and the member Messages inbox so the styling stays consistent.
import { categoryLabel } from "@/lib/support-shared";

const CATEGORY_STYLES: Record<string, string> = {
  tech_support: "bg-purple-100 text-purple-700",
  my_account: "bg-cyan-100 text-cyan-700",
  suggestions: "bg-pink-100 text-pink-700",
  general: "bg-slate-100 text-slate-700",
};

export function TicketCategoryBadge({
  category,
  className = "",
}: {
  category: string;
  className?: string;
}) {
  const style = CATEGORY_STYLES[category] ?? "bg-slate-100 text-slate-700";
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${style} ${className}`}
    >
      {categoryLabel(category)}
    </span>
  );
}
