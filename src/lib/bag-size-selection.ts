// Which bag size the calculator shows as selected.
//
// The calculator no longer opens with a size already chosen. Once the pet's
// weight and activity level are both in, the size their weight points to is
// selected for them and highlighted. A member who picks a size themselves — or
// whose size arrives from a saved pet, a shared link, or a restored plan — keeps
// it, and the calculator only suggests the size their weight points to.

import { recommendSize, type SizeOption } from "./calculator-math";

export type BagSizeDecision = {
  /** The size the calculator shows as selected ("" when nothing is chosen). */
  size: string;
  /** The size the pet's weight points to, once weight and activity are both in. */
  recommended: string | null;
  /** True when the calculator picked the size for the member. */
  autoSelected: boolean;
};

/**
 * The size the pet's weight points to, limited to the sizes this food system
 * actually offers (XL falls back to Large when the system has no XL bag).
 * Returns null until both the weight and the activity level are entered.
 */
export function recommendedBagSize(
  weight: string,
  activityLevel: string,
  availableSizes: SizeOption[],
): string | null {
  if (!activityLevel) return null;
  const weightLbs = parseFloat(weight);
  if (!Number.isFinite(weightLbs) || weightLbs <= 0) return null;

  const rec = recommendSize(weightLbs);
  if (!rec) return null;

  const offered = (label: string) =>
    availableSizes.some((s) => s.label === label);
  if (offered(rec)) return rec;
  if (rec === "XL" && offered("Large")) return "Large";
  return null;
}

/**
 * The size to show as selected, plus the size to suggest.
 *
 * - nothing entered yet → nothing selected;
 * - weight + activity in, member has not picked → the recommended size is
 *   selected for them;
 * - member picked a size → their pick stands and `recommended` is what the
 *   calculator suggests instead.
 */
export function resolveBagSize({
  weight,
  activityLevel,
  availableSizes,
  currentSize,
  userPicked,
}: {
  weight: string;
  activityLevel: string;
  availableSizes: SizeOption[];
  /** The size currently held in the calculator's own state. */
  currentSize: string;
  /** True once the member (or a saved pet / shared link) chose a size. */
  userPicked: boolean;
}): BagSizeDecision {
  const recommended = recommendedBagSize(weight, activityLevel, availableSizes);

  if (!userPicked) {
    return {
      size: recommended ?? "",
      recommended,
      autoSelected: Boolean(recommended),
    };
  }

  return { size: currentSize, recommended, autoSelected: false };
}
