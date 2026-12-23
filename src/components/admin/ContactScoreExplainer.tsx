// Explains the prospect "heat" score: the weights that build it and the
// temperature bands it falls into. Opened by clicking the temperature pill.
//
// Styling stays on design tokens — the hot/warm chips reuse the same
// `prospect-*` tokens as the pill itself so the legend matches the badge.

import { Flame, Snowflake, Sun, Thermometer } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ContactTier } from "@/lib/contact-types";
import {
  COOL_THRESHOLD,
  HOT_THRESHOLD,
  WARM_THRESHOLD,
} from "@/lib/contact-scoring";

export const TIER_STYLES: Record<
  ContactTier,
  { label: string; className: string; Icon: typeof Flame }
> = {
  hot: {
    label: "Hot",
    className:
      "border-prospect-hot-border bg-prospect-hot text-prospect-hot-foreground",
    Icon: Flame,
  },
  warm: {
    label: "Warm",
    className:
      "border-prospect-warm-border bg-prospect-warm text-prospect-warm-foreground",
    Icon: Sun,
  },
  cool: {
    label: "Cool",
    className: "border-border bg-accent text-accent-foreground",
    Icon: Thermometer,
  },
  cold: {
    label: "Cold",
    className: "border-border bg-muted text-muted-foreground",
    Icon: Snowflake,
  },
};

// Mirrors the weights in src/lib/contact-scoring.ts. A row shows either the
// points it can earn (`points`) or, for a click that only sets a floor, the
// temperature it guarantees (`note`) — never a points figure it doesn't earn.
const WEIGHTS: {
  label: string;
  detail: string;
  points?: string;
  note?: string;
}[] = [
  {
    label: "Buy Now clicks",
    detail: "9 pts each · up to 5 clicks",
    points: "45",
  },
  {
    label: "Learn More clicks",
    detail: "No points of their own — one click makes them Warm",
    note: "Warm",
  },
  { label: "Videos finished", detail: "5 pts each · up to 5", points: "25" },
  { label: "Page views", detail: "2 pts each · up to 10", points: "20" },
  { label: "Links sent", detail: "2 pts each · up to 4", points: "8" },
  {
    label: "Recent activity",
    detail: "15 within 2 days · 10 within a week · 5 within 2 weeks",
    points: "15",
  },
];

const BANDS: { tier: ContactTier; range: string }[] = [
  { tier: "hot", range: `${HOT_THRESHOLD}+` },
  { tier: "warm", range: `${WARM_THRESHOLD}–${HOT_THRESHOLD - 1}` },
  { tier: "cool", range: `${COOL_THRESHOLD}–${WARM_THRESHOLD - 1}` },
  { tier: "cold", range: `0–${COOL_THRESHOLD - 1}` },
];

export function ContactScoreExplainer({
  tier,
  score,
}: {
  tier?: ContactTier;
  score?: number;
}) {
  const current = typeof tier === "string" ? TIER_STYLES[tier] : null;

  return (
    <div className="space-y-3 p-3">
      <div>
        <p className="font-heading text-sm font-bold">How heat is scored</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Every prospect earns 0–100 points from what they do with the links you
          send. Each activity only counts up to a set maximum, so one busy day
          can't keep a prospect hot forever.
        </p>
      </div>

      <ul className="space-y-1.5">
        {WEIGHTS.map((w) => (
          <li key={w.label} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-tight">{w.label}</p>
              <p className="text-[11px] leading-tight text-muted-foreground">
                {w.detail}
              </p>
            </div>
            {w.points ? (
              <span className="shrink-0 text-xs font-bold tabular-nums text-muted-foreground">
                +{w.points}
              </span>
            ) : (
              <span className="shrink-0 rounded-full border border-prospect-warm-border bg-prospect-warm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-prospect-warm-foreground">
                {w.note}
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="rounded-md border border-prospect-hot-border/40 bg-prospect-hot/10 p-2">
        <p className="text-[11px] font-bold leading-tight text-foreground">
          One Buy Now click makes a prospect Hot
        </p>
        <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
          A Buy Now click is the goal of every share, so it jumps straight to
          Hot and stays there. The score keeps climbing from there.
        </p>
      </div>

      <div className="rounded-md border border-prospect-warm-border bg-prospect-warm/60 p-2">
        <p className="text-[11px] font-bold leading-tight text-foreground">
          One Learn More click makes a prospect Warm
        </p>
        <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
          A Learn More click shows real product interest, so it jumps straight
          to Warm. A Buy Now click still takes them on to Hot.
        </p>
      </div>

      <div className="rounded-md border border-border/60 bg-muted/40 p-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          Temperature
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {BANDS.map(({ tier: bandTier, range }) => {
            const { label, className, Icon } = TIER_STYLES[bandTier];
            return (
              <span
                key={bandTier}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  className,
                )}
              >
                <Icon className="h-3 w-3" />
                {label}
                <span className="tabular-nums opacity-80">{range}</span>
              </span>
            );
          })}
        </div>
      </div>

      {current && typeof score === "number" && (
        <p className="text-xs text-muted-foreground">
          This prospect:{" "}
          <span className="font-bold text-foreground tabular-nums">
            {score}/100
          </span>{" "}
          — {current.label}
        </p>
      )}
    </div>
  );
}
