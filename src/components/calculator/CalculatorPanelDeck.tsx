// One shared slot under the calculator results for the four action panels.
//
// Only one panel is open at a time: the deck animates its height open/closed and
// the incoming panel slides in place of the outgoing one, so the panels never
// stack down the page. The last shown panel stays mounted while the deck
// collapses, so the content doesn't vanish before the height finishes.

import { useEffect, useRef, useState, type ReactNode } from "react";

export type CalculatorPanelKey = "save" | "pets" | "restore" | "compare";

export type CalculatorPanelDeckProps = {
  /** Which panel is open, or null when every panel is closed. */
  active: CalculatorPanelKey | null;
  panels: Record<CalculatorPanelKey, ReactNode>;
};

export function CalculatorPanelDeck({
  active,
  panels,
}: CalculatorPanelDeckProps) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(0);
  // Keeps the outgoing panel rendered while the deck collapses.
  const [shown, setShown] = useState<CalculatorPanelKey | null>(active);

  useEffect(() => {
    if (active) setShown(active);
  }, [active]);

  const open = active !== null;
  const key = active ?? shown;

  // Track the content's natural height so the deck can animate between panels
  // of different sizes (and between open and closed).
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [key]);

  return (
    <div
      className={`overflow-hidden transition-[height,opacity,margin-top] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open ? "mt-5 opacity-100" : "mt-0 opacity-0"
      }`}
      style={{ height: open ? height : 0 }}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        ref={innerRef}
        key={key ?? "closed"}
        // flow-root stops a panel's own top margin (the compare section's
        // mt-6) from collapsing through this wrapper. Without it the margin
        // pushes the panel down instead of adding to offsetHeight, so the
        // measured height comes up short and the deck clips the bottom of the
        // panel — the labels under the compare prices.
        className={`flow-root ${open ? "animate-calc-panel-in" : ""}`}
      >
        {key ? panels[key] : null}
      </div>
    </div>
  );
}
