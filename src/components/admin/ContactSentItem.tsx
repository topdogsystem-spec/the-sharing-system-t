import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import {
  BookOpen,
  Calculator,
  Copy,
  ExternalLink,
  Film,
  Loader2,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { deleteShareToken } from "@/lib/share-tokens.functions";
import { copyText } from "@/lib/clipboard";
import { buildBundleShareUrl, buildShareUrl } from "@/lib/productLinks";
import { abbreviateTitle, contactPageLabel } from "@/lib/contact-page-labels";
import {
  CONTACT_ACTIVITY_LABELS,
  type ContactActivityItem,
} from "@/lib/contact-types";
import { cn } from "@/lib/utils";

/**
 * One page that was sent to a contact, with the same per-video breakdown the
 * member sees on My Sharing Stats: views, Shop Now clicks, Learn More clicks
 * and watched % for every video on the page — plus a copy button so the same
 * link can be sent again later, and a delete button to drop the send (and its
 * stats) from the contact's history.
 *
 * The purchased mark now lives at the contact level (the Client button at the
 * top of the card), so there is no per-send checkbox here.
 */
export function ContactSentItem({
  item,
  onDeleted,
}: {
  item: ContactActivityItem;
  /** The send was deleted — reload the contact so its stats re-score. */
  onDeleted?: () => void;
}) {
  const deleteShare = useServerFn(deleteShareToken);
  const [copying, setCopying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isBundle = item.pageType === "bundle";
  const isShare = item.pageType === "video" || item.pageType === "bundle";
  const breakdown = item.videoBreakdown ?? [];
  const pageIds = item.pageIds ?? [];
  const sumVideoViews = breakdown.reduce((acc, v) => acc + v.views, 0);
  const sumVideoBuy = breakdown.reduce((acc, v) => acc + v.buyClicks, 0);
  const sumVideoLearn = breakdown.reduce(
    (acc, v) => acc + v.learnMoreClicks,
    0,
  );

  // Even for a single video share where breakdown might not have been recorded separately,
  // ensure the video row displays with its full stats and layout.
  const videoItems =
    breakdown.length > 0
      ? breakdown
      : item.youtubeId
        ? [
            {
              youtubeId: item.youtubeId,
              videoName: item.title || "Video",
              views: item.views,
              buyClicks: item.buyClicks,
              learnMoreClicks: item.learnMoreClicks,
              completions: item.completions,
              watchedPct: item.watchedPct,
            },
          ]
        : [];

  const pageItems = pageIds.map((id) => {
    // The calculator, a blog article (by its saved title when the server found
    // it), or any other library page — never the raw `blog:<slug>` id.
    const label = contactPageLabel(id, item.pageTitles);
    const views = Math.max(0, item.views - sumVideoViews);
    const buyClicks = Math.max(0, item.buyClicks - sumVideoBuy);
    const learnMoreClicks = Math.max(0, item.learnMoreClicks - sumVideoLearn);
    return { ...label, views, buyClicks, learnMoreClicks };
  });

  const showTable = isShare && (videoItems.length > 0 || pageItems.length > 0);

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

  // Same confirmation and wording as the delete on My Sharing Stats: the link
  // and its analytics go away together, and the link stops working.
  const deleteSend = async () => {
    if (!item.shareToken || !isShare) return;
    if (
      !window.confirm(
        "Delete this share link and its stats? This cannot be undone.",
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      await deleteShare({
        data: {
          token: item.shareToken,
          pageType: isBundle ? "bundle" : "video",
        },
      });
      toast.success("Share deleted");
      onDeleted?.();
    } catch {
      toast.error("Could not delete this share. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  // The header carries the send itself (the bundle message / page title), so it
  // wears the share mark; the individual videos get their own video icon in the
  // table below.

  return (
    <li className="rounded-lg border border-border/60 bg-card px-3 py-2.5 shadow-none">
      {/* Header: what was sent, when, and the actions on it */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Send className="h-3.5 w-3.5" />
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
            <button
              type="button"
              onClick={() => void deleteSend()}
              disabled={deleting}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
              aria-label="Delete share link"
              title="Delete share link"
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Per-video and per-page stats table */}
      {isShare && showTable ? (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/60 text-left uppercase tracking-wide text-muted-foreground">
                <th className="pb-1 pr-3 font-semibold">
                  {isBundle ? "Bundle Contents" : "Video"}
                </th>
                <th className="pb-1 pr-3 text-right font-semibold">Views</th>
                <th className="pb-1 pr-3 text-right font-semibold">Shop Now</th>
                <th className="pb-1 pr-3 text-right font-semibold">
                  Learn More
                </th>
                <th className="pb-1 text-right font-semibold">Watched</th>
              </tr>
            </thead>
            <tbody>
              {videoItems.map((v) => (
                <tr
                  key={v.youtubeId}
                  className="border-b border-border/40 last:border-0"
                >
                  <td className="py-1 pr-3">
                    <span className="flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5 shrink-0 text-primary" />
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
              {pageItems.map((p) => (
                <tr
                  key={`page-${p.id}`}
                  className="border-b border-border/40 last:border-0"
                >
                  <td className="py-1 pr-3">
                    <span className="flex items-center gap-1.5">
                      {p.kind === "blog" ? (
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-blog-icon" />
                      ) : (
                        <Calculator className="h-3.5 w-3.5 shrink-0 text-calc-icon" />
                      )}
                      <span className="truncate font-medium" title={p.title}>
                        {abbreviateTitle(p.title)}
                      </span>
                    </span>
                  </td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    {p.views}
                  </td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    <Count value={p.buyClicks} />
                  </td>
                  <td className="py-1 pr-3 text-right tabular-nums">
                    <Count value={p.learnMoreClicks} />
                  </td>
                  <td className="py-1 text-right tabular-nums">
                    <span className="font-medium">0%</span>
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
