// Owns the calculator's bag-size choice.
//
// The calculator opens with no size selected. Once the pet's weight and
// activity level are both in, the size their weight points to is selected for
// the member and highlighted with the orange recommendation popup. A size the
// member picks themselves — or one that arrives from a saved pet, a shared
// link, or a restored plan — always wins, and from then on the calculator only
// suggests the size their weight points to.

import { useCallback, useEffect, useRef, useState } from "react";
import { resolveBagSize } from "@/lib/bag-size-selection";
import type { SizeOption } from "@/lib/calculator-math";

export type UseBagSizeSelectionArgs = {
  weight: string;
  activityLevel: string;
  availableSizes: SizeOption[];
  /** A size the calculator was opened with, if any. */
  initialSize?: string;
};

export function useBagSizeSelection({
  weight,
  activityLevel,
  availableSizes,
  initialSize = "",
}: UseBagSizeSelectionArgs) {
  const [pickedSize, setPickedSize] = useState(initialSize);
  const [pickedByUser, setPickedByUser] = useState(initialSize.length > 0);
  const [pulseSize, setPulseSize] = useState<string | null>(null);
  const [tooltipDismissed, setTooltipDismissed] = useState(false);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** The member (or a saved pet / shared link) chose a size — theirs to keep. */
  const pickSize = useCallback((v: string) => {
    setPickedSize(v);
    setPickedByUser(true);
  }, []);

  /** Back to no size at all, so the calculator picks again from the weight. */
  const resetSize = useCallback(() => {
    setPickedSize("");
    setPickedByUser(false);
  }, []);

  const { size, recommended, autoSelected } = resolveBagSize({
    weight,
    activityLevel,
    availableSizes,
    currentSize: pickedSize,
    userPicked: pickedByUser,
  });

  // Highlight the size the weight points to: the one just picked for the member,
  // or — when they chose a different size — the one they should consider.
  useEffect(() => {
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    if (!recommended) {
      setPulseSize(null);
      return;
    }
    if (autoSelected || recommended !== size) {
      setPulseSize(recommended);
      setTooltipDismissed(false);
      pulseTimer.current = setTimeout(() => setPulseSize(null), 5000);
    } else {
      setPulseSize(null);
    }
    return () => {
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    };
  }, [recommended, autoSelected, size]);

  const dismissTooltip = useCallback(() => setTooltipDismissed(true), []);

  return {
    size,
    recommended,
    autoSelected,
    pickSize,
    resetSize,
    pulseSize,
    tooltipDismissed,
    dismissTooltip,
  };
}
