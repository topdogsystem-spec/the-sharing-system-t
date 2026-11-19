import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowDownUp, Check } from "lucide-react";
import type { RepPageRow } from "@/lib/rep-dashboard.server";

export type SortKey =
  "recent" | "buyClicks" | "learnMore" | "views" | "completions";

export const SORT_LABELS: Record<SortKey, string> = {
  recent: "Most recently sent",
  buyClicks: "Most Buy Clicks",
  learnMore: "Most Learn More Clicks",
  views: "Most Views",
  completions: "Most Completions",
};

export const SORT_ORDER: SortKey[] = [
  "recent",
  "buyClicks",
  "learnMore",
  "views",
  "completions",
];

export function sortPages(pages: RepPageRow[], key: SortKey): RepPageRow[] {
  return [...pages].sort((a, b) => {
    switch (key) {
      case "recent":
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      case "buyClicks":
        return b.buyClicks - a.buyClicks;
      case "learnMore":
        return b.learnMoreClicks - a.learnMoreClicks;
      case "views":
        return b.views - a.views;
      case "completions":
        return b.completions - a.completions;
      default:
        return 0;
    }
  });
}

export function VideoSortMenu({
  sortKey,
  onSortChange,
}: {
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <ArrowDownUp className="h-4 w-4" />
          <span>Sort</span>
          <span className="hidden text-muted-foreground sm:inline">
            : {SORT_LABELS[sortKey]}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SORT_ORDER.map((key) => (
          <DropdownMenuItem key={key} onClick={() => onSortChange(key)}>
            <span className="flex-1">{SORT_LABELS[key]}</span>
            {sortKey === key && <Check className="h-4 w-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
