// Expanded compare section portal / container.
// When portalId is given, the expanded compare section renders full width
// into that slot element instead of inside the calculator card.
// Toggle button is rendered inside the calculator action row.

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type CalculatorCompareBarProps = {
  open: boolean;
  onToggle?: () => void;
  portalId?: string;
  children?: ReactNode;
};

export function CalculatorCompareBar({
  open,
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

  if (!open || !children) return null;

  return <>{slot ? createPortal(children, slot) : children}</>;
}
