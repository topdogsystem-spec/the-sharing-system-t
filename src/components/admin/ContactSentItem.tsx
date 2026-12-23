import { useState } from "react";
import { format } from "date-fns";
import {
  BookOpen,
  Copy,
  ExternalLink,
  Film,
  Loader2,
  Send,
} from "lucide-react";
import { toast } from "sonner";

import { copyText } from "@/lib/clipboard";
import { buildBundleShareUrl, buildShareUrl } from "@/lib/productLinks";
import { findLibraryPage } from "@/lib/library-pages";
import {
  CONTACT_ACTIVITY_LABELS,
  type ContactActivityItem,
} from "@/lib/contact-types";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";

/**
 * One page that was sent to a contact, with the same per-video breakdown the
 * member sees on My Sharing Stats: views, Shop Now clicks, Learn More clicks
 * and watched % for every video on the page — plus a Purchased toggle and a
 * copy button so the same link can be sent again later.
 */
export function ContactSentItem({
  item,
  toggling,
  onTogglePurchased,
}: {
  item: ContactActivityItem;
  toggling: boolean;
  onTogglePurchased: (item: ContactActivityItem) => void;
}) {
  const [copying, setCopying] = useState(false);
  const isBundle = item.pageType === "bundle";
  const isShare = item.pageType === "video" || item.pageType === "bundle";
  const breakdown = item.videoBreakdown;
  const showTable = breakdown.length > 1;

  const copyLink = async () => {
    if (!item.shareToken) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = isBundle
      ? buildBundleShareUrl(item.shareToken, origin)
      : buildShareUrl(item.youtubeId ?? "", origin, item.shareToken);
    setCopying(true);
    const ok = await copyText(url);
    setCopying(false);
    if (ok) toast.success("Share link copied — ready to send again");
    else toast.error("Could not copy the link.");
  };

  const Icon = isBundle ? Film : Send;

  return (
    <li className="rounded-lg border border-border/60 bg-card px-3 py-2.5">
      {/* Header: what was sent, when, and the actions on it */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {item.title || CONTACT_ACTIVITY_LABELS[item.kind]}
            </p>
            <p className="text-xs text-muted-foreground">
              {isShare
                ? isBundle
                  ? "Bundle"
                  : "Video page"
                : CONTACT_ACTIVITY_LABELS[item.kind]}{" "}
              · {format(new Date(item.occurredAt), "MMM d, yyyy")}
            </p>
          </div>
        </div>

        {isShare && (
          <div className="flex shrink-0 items-center gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Checkbox
                checked={item.purchased}
                disabled={toggling}
                onCheckedChange={() => onTogglePurchased(item)}
                aria-label="Mark as purchased"
              />
              Purchased
            </label>
            <button
              type="button"
              onClick={() => void copyLink()}
              disabled={copying}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
              aria-label="Copy share link"
              title="Copy share link"
            >
              {copying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Per-video stats */}
      {isShare && showTable ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/60 text-left uppercase tracking-wide text-muted-foreground">
                <th className="pb-1 pr-3 font-semibold">Video</th>
                <th className="pb-1 pr-3 text-right font-semibold">Views</th>
                <th className="pb-1 pr-3 text-right font-semibold">Shop Now</th>
                <th className="pb-1 pr-3 text-right font-semibold">
                  Learn More
                </th>
                <th className="pb-1 text-right font-semibold">Watched</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((v) => (
                <tr
                  key={v.youtubeId}
                  className="border-b border-border/40 last:border-0"
                >
                  <td className="py-1 pr-3">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium">
                        {v.videoName ?? "Video"}
                      </span>
                      <a
                        href={`https://www.youtube.com/watch?v=${v.youtubeId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-muted-foreground/60 hover:text-primary"
                        aria-label="Open on YouTube"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </span>
                  </td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    {v.views}
                  </td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    <Count value={v.buyClicks} />
                  </td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    <Count value={v.learnMoreClicks} />
                  </td>
                  <td className="py-1 text-right tabular-nums">
                    <span className="font-medium">{v.watchedPct}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : isShare ? (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground">{item.views}</span>{" "}
            views
          </span>
          <span className="inline-flex items-center gap-1">
            <Count value={item.buyClicks} /> Shop Now
          </span>
          <span className="inline-flex items-center gap-1">
            <Count value={item.learnMoreClicks} /> Learn More
          </span>
          <span>
            <span className="font-semibold text-foreground">
              {item.watchedPct}%
            </span>{" "}
            watched
          </span>
        </p>
      ) : null}

      {/* Pages carried by this send (the calculator today) */}
      {(item.pageIds ?? []).length > 0 && (
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            {(item.pageIds ?? [])
              .map((id) => findLibraryPage(id)?.title ?? id)
              .join(" + ")}
          </span>
        </p>
      )}
    </li>
  );
}

/**
 * A click count that stands out once it is above zero — the same light blue
 * pill the member sees on My Sharing Stats (see VideoSentRow).
 */
function Count({ value }: { value: number }) {
  if (value <= 0) return <span className="tabular-nums">{value}</span>;
  return (
    <span
      className={cn(
        "inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-primary",
      )}
    >
      {value}
    </span>
  );
}
