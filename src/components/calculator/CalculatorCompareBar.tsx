// Thin "Compare to Your Current Brand" toggle bar + expanded compare section.
// When a portalId is given, the expanded compare section renders full width
// into that slot element (below the carousel and calculator on the
// side-by-side desktop layout) instead of inside the calculator card.

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type CalculatorCompareBarProps = {
  open: boolean;
  onToggle: () => void;
  portalId?: string;
  children?: ReactNode;
};

export function CalculatorCompareBar({
  open,
  onToggle,
  portalId,
  children,
}: CalculatorCompareBarProps) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof document === "undefined" || !portalId) {
      setSlot(null);
      return;
    }
    setSlot(document.getElementById(portalId));
  }, [portalId]);

  return (
    <>
      <div className="border-t border-white/10 pt-3 text-center">
        <button
          type="button"
          onClick={onToggle}
          className="group inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold tracking-wide text-white/90 transition-all hover:text-white"
        >
          <span>Compare to Your Current Brand</span>
          <span className="text-[10px] text-white/60 transition-transform">
            {open ? "▲" : "▼"}
          </span>
        </button>
      </div>
      {open &&
        children &&
        (slot ? createPortal(children, slot) : <>{children}</>)}
    </>
  );
}
