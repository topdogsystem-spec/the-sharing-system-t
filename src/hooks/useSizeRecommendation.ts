// Bag-size recommendation for the calculator.
// Owns the orange recommendation popup state: it appears when a weight is
// entered (or when the member overrides the recommended size) and auto-hides.

import { useCallback, useEffect, useRef, useState } from "react";
import { recommendSize, type SizeOption } from "@/lib/calculator-math";

export type UseSizeRecommendationArgs = {
  weightNum: number;
  hasWeight: boolean;
  availableSizes: SizeOption[];
  selectedSize: string;
  onSelectSize: (size: string) => void;
};

export function useSizeRecommendation({
  weightNum,
  hasWeight,
  availableSizes,
  selectedSize,
  onSelectSize,
}: UseSizeRecommendationArgs) {
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Always recompute on weight change so a stale recommendation from a
  // previous weight is cleared when the new weight's recommended size already
  // matches the selection.
  useEffect(() => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    if (!hasWeight || availableSizes.length === 0) {
      setPulseSize(null);
      return;
    }
    const rec = recommendSize(weightNum);
    if (!rec) {
      setPulseSize(null);
      return;
    }
    const hasRec = availableSizes.some((s) => s.label === rec);
    const finalRec = hasRec ? rec : rec === "XL" ? "Large" : null;
    if (finalRec && finalRec !== selectedSize) {
      setPulseSize(finalRec);
      setTooltipDismissed(false);
      pulseTimer.current = setTimeout(() => setPulseSize(null), 5000);
    } else {
      setPulseSize(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weightNum, hasWeight]);

  // The size the calculator would pick for the current weight, limited to the
  // sizes this system actually offers (XL falls back to Large when absent).
  const recommendedSizeForWeight = useCallback((): string | null => {
    if (!hasWeight || availableSizes.length === 0) return null;
    const rec = recommendSize(weightNum);
    if (!rec) return null;
    const hasRec = availableSizes.some((s) => s.label === rec);
    const finalRec = hasRec ? rec : rec === "XL" ? "Large" : null;
    if (!finalRec) return null;
    return availableSizes.some((s) => s.label === finalRec) ? finalRec : null;
  }, [hasWeight, availableSizes, weightNum]);

  // Manual size change. When the member overrides the recommended size, the
  // same orange recommendation popup that appears on weight entry is shown
  // above the suggested size (no separate toast).
  const handleSizeChange = useCallback(
    (next: string) => {
      onSelectSize(next);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      const rec = recommendedSizeForWeight();
      if (!rec || rec === next) {
        setPulseSize(null);
        return;
      }
      setPulseSize(rec);
      setTooltipDismissed(false);
      pulseTimer.current = setTimeout(() => setPulseSize(null), 8000);
    },
    [onSelectSize, recommendedSizeForWeight],
  );

  const dismissTooltip = useCallback(() => setTooltipDismissed(true), []);

  return { pulseSize, tooltipDismissed, dismissTooltip, handleSizeChange };
}
