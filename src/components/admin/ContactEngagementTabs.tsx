// The three-way engagement panel on a contact's card.
//
// Share Stats / Calc Stats / Orders sit in one segmented row; the panel below
// slides left or right to whichever one is picked. All three stay mounted, so
// half-typed order details survive a look at another tab, and the frame is
// measured to the active panel so no dead space is left behind.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Calculator, Send, ShoppingBag } from "lucide-react";

import type { ContactWithStats } from "@/lib/contact-types";
import { cn } from "@/lib/utils";
import { ContactOrdersPanel } from "./ContactOrdersPanel";
import { ContactSentItem } from "./ContactSentItem";

type TabKey = "share" | "calc" | "orders";

const TABS: { key: TabKey; label: string; Icon: LucideIcon }[] = [
  { key: "share", label: "Share Stats", Icon: Send },
  { key: "calc", label: "Calc Stats", Icon: Calculator },
  { key: "orders", label: "Orders", Icon: ShoppingBag },
];

// Measure before paint on the client, after paint on the server render.
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function ContactEngagementTabs({
  contact,
  onChanged,
}: {
  contact: ContactWithStats;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<TabKey>("share");
  const index = TABS.findIndex((t) => t.key === tab);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [height, setHeight] = useState<number | undefined>(undefined);

  // The frame is as tall as the panel in view, so switching tabs never leaves
  // the shorter tab floating in the tallest one's space.
  useIsoLayoutEffect(() => {
    const el = panelRefs.current[index];
    if (!el) return;
    const sync = () => setHeight(el.offsetHeight);
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [index, contact.id]);

  const sharePanel =
    contact.history.length === 0 ? (
      <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
        Nothing sent yet. Use Share to build a bundle for {contact.firstName}.
      </p>
    ) : (
      <>
        <ul className="space-y-2">
          {contact.history.slice(0, 8).map((item) => (
            <ContactSentItem key={item.id} item={item} />
          ))}
        </ul>
        {contact.history.length > 8 && (
          <p className="mt-1 text-xs text-muted-foreground">
            +{contact.history.length - 8} earlier{" "}
            {contact.history.length - 8 === 1 ? "send" : "sends"}
          </p>
        )}
      </>
    );

  const calcPanel = (
    <div className="rounded-lg border border-dashed border-border px-3 py-6 text-center">
      <Calculator
        className="mx-auto h-6 w-6 text-muted-foreground"
        aria-hidden="true"
      />
      <p className="mt-2 text-sm font-semibold">Calculator stats are coming</p>
      <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
        Once calculator shares are tracked, this tab will show what{" "}
        {contact.firstName} entered and saved.
      </p>
    </div>
  );

  return (
    <div>
      <div
        role="tablist"
        aria-label="Contact engagement"
        className="flex gap-1 rounded-lg border border-border/60 bg-muted/40 p-1"
      >
        {TABS.map(({ key, label, Icon }) => {
          const active = key === tab;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(key)}
              className={cn(
                "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors",
                active
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {/* On a phone the three labels need the whole width, so the
                  icons step aside rather than squeeze the words. */}
              <Icon
                className="hidden h-3.5 w-3.5 shrink-0 sm:block"
                aria-hidden="true"
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 overflow-hidden" style={{ height }}>
        <div
          className="flex items-start transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          <div
            ref={(el) => {
              panelRefs.current[0] = el;
            }}
            className="w-full shrink-0"
            aria-hidden={index !== 0}
          >
            {sharePanel}
          </div>
          <div
            ref={(el) => {
              panelRefs.current[1] = el;
            }}
            className="w-full shrink-0"
            aria-hidden={index !== 1}
          >
            {calcPanel}
          </div>
          <div
            ref={(el) => {
              panelRefs.current[2] = el;
            }}
            className="w-full shrink-0"
            aria-hidden={index !== 2}
          >
            <ContactOrdersPanel contact={contact} onChanged={onChanged} />
          </div>
        </div>
      </div>
    </div>
  );
}
