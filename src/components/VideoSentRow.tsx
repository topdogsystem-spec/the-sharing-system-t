import { format } from "date-fns";
import { ExternalLink, Loader2, Copy, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { RepPageRow } from "@/lib/rep-dashboard.server";

export function VideoSentRow({
  p,
  editingToken,
  editValue,
  savingName,
  copyingToken,
  deletingToken,
  togglingToken,
  setEditValue,
  setEditingToken,
  saveRecipientName,
  copyShareLink,
  deleteRow,
  togglePurchased,
}: {
  p: RepPageRow;
  editingToken: string | null;
  editValue: string;
  savingName: boolean;
  copyingToken: string | null;
  deletingToken: string | null;
  togglingToken: string | null;
  setEditValue: (v: string) => void;
  setEditingToken: (t: string | null) => void;
  saveRecipientName: (token: string, pageType: "video" | "bundle") => void;
  copyShareLink: (p: RepPageRow) => void;
  deleteRow: (token: string, pageType: "video" | "bundle") => void;
  togglePurchased: (
    token: string,
    pageType: "video" | "bundle",
    current: boolean,
  ) => void;
}) {
  const isBundle = p.pageType === "bundle";
  const breakdown = p.videoBreakdown ?? [];
  const showBreakdown = isBundle && breakdown.length > 1;
  return (
    <tr key={p.token} className="border-b last:border-0 align-top">
      {/* Shared with — badge, page title, recipient name */}
      <td className="py-2 pr-4">
        <span
          className={`mb-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
            isBundle
              ? "bg-primary/10 text-primary"
              : "bg-secondary text-muted-foreground"
          }`}
        >
          {isBundle ? "Bundle" : "Video"}
        </span>
        {p.title && (
          <p className="mb-1 max-w-[14rem] truncate text-sm font-semibold text-foreground">
            {p.title}
          </p>
        )}
        {editingToken === p.token ? (
          <input
            autoFocus
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter")
                void saveRecipientName(p.token, p.pageType);
              if (e.key === "Escape") setEditingToken(null);
            }}
            onBlur={() => void saveRecipientName(p.token, p.pageType)}
            disabled={savingName}
            placeholder="Enter name…"
            className="w-32 rounded border border-input bg-background px-1.5 py-0.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        ) : (
          <button
            onClick={() => {
              setEditingToken(p.token);
              setEditValue(p.recipientName ?? "");
            }}
            className={`block text-left hover:underline ${
              p.recipientName
                ? "font-medium text-foreground"
                : "italic text-muted-foreground/60"
            }`}
          >
            {p.recipientName ?? "No Name"}
          </button>
        )}
      </td>

      {/* Video(s) */}
      <td className="py-2 pr-4">
        {showBreakdown ? (
          <ul className="space-y-1.5">
            {breakdown.map((v) => (
              <li key={v.youtubeId} className="flex items-center gap-2">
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
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-2">
            <span className="truncate font-medium">
              {p.videoName ?? "Video"}
            </span>
            {p.youtubeId && (
              <a
                href={`https://www.youtube.com/watch?v=${p.youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-muted-foreground/60 hover:text-primary"
                aria-label="Open on YouTube"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </td>

      {/* Views */}
      <td className="py-2 pr-4 tabular-nums align-top">
        {showBreakdown ? (
          <ul className="space-y-1.5">
            {breakdown.map((v) => (
              <li key={v.youtubeId}>{v.views}</li>
            ))}
          </ul>
        ) : (
          p.views
        )}
      </td>

      {/* Buy clicks */}
      <td className="py-2 pr-4 tabular-nums align-top">
        {showBreakdown ? (
          <ul className="space-y-1.5">
            {breakdown.map((v) => (
              <li key={v.youtubeId}>
                {v.buyClicks > 0 ? (
                  <span
                    title="This is a strong indication that your prospect has made a purchase. If confirmed, check the Purchased box to track your success."
                    className="inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary"
                  >
                    {v.buyClicks}
                  </span>
                ) : (
                  v.buyClicks
                )}
              </li>
            ))}
          </ul>
        ) : p.buyClicks > 0 ? (
          <span
            title="This is a strong indication that your prospect has made a purchase. If confirmed, check the Purchased box to track your success."
            className="inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary"
          >
            {p.buyClicks}
          </span>
        ) : (
          p.buyClicks
        )}
      </td>

      {/* Learn More clicks */}
      <td className="py-2 pr-4 tabular-nums align-top">
        {showBreakdown ? (
          <ul className="space-y-1.5">
            {breakdown.map((v) => (
              <li key={v.youtubeId}>
                {v.learnMoreClicks > 0 ? (
                  <span
                    title="This is a strong indication that your prospect has made a purchase. If confirmed, check the Purchased box to track your success."
                    className="inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary"
                  >
                    {v.learnMoreClicks}
                  </span>
                ) : (
                  v.learnMoreClicks
                )}
              </li>
            ))}
          </ul>
        ) : p.learnMoreClicks > 0 ? (
          <span
            title="This is a strong indication that your prospect has made a purchase. If confirmed, check the Purchased box to track your success."
            className="inline-flex min-w-[1.5rem] items-center justify-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary"
          >
            {p.learnMoreClicks}
          </span>
        ) : (
          p.learnMoreClicks
        )}
      </td>

      {/* Completions (with completion rate %) */}
      <td className="py-2 pr-4 tabular-nums align-top">
        {showBreakdown ? (
          <ul className="space-y-1.5">
            {breakdown.map((v) => (
              <li key={v.youtubeId}>
                <span>{v.completions}</span>
                <span className="ml-1 text-xs text-muted-foreground">
                  (
                  {v.views > 0
                    ? Math.round((v.completions / v.views) * 100)
                    : 0}
                  %)
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <span>
            {p.completions}
            <span className="ml-1 text-xs text-muted-foreground">
              ({p.views > 0 ? Math.round((p.completions / p.views) * 100) : 0}%)
            </span>
          </span>
        )}
      </td>

      {/* Purchased — rep manually ticks when a sale is made */}
      <td className="py-2 pr-4 align-top">
        <Checkbox
          checked={p.purchased}
          onCheckedChange={() =>
            togglePurchased(p.token, p.pageType, p.purchased)
          }
          disabled={togglingToken === p.token}
          aria-label="Mark as purchased"
        />
      </td>

      {/* Created date */}
      <td className="py-2 align-top text-xs whitespace-nowrap text-muted-foreground">
        {format(new Date(p.createdAt), "MMM d, yyyy")}
      </td>

      {/* Copy link + Delete */}
      <td className="py-2 pl-2 pr-0 align-top">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void copyShareLink(p)}
            disabled={copyingToken === p.token}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
            aria-label="Copy share link"
            title="Copy share link"
          >
            {copyingToken === p.token ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Delete this share link and its stats? This cannot be undone.",
                )
              ) {
                void deleteRow(p.token, p.pageType);
              }
            }}
            disabled={deletingToken === p.token}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
            aria-label="Delete share link"
            title="Delete share link"
          >
            {deletingToken === p.token ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </td>
    </tr>
  );
}
