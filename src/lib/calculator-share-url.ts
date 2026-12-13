// Builds the shareable calculator URL that carries the current inputs, so a
// member can hand a client a link that opens the calculator already filled in.

export type CalculatorShareUrlParams = {
  weight: string;
  activityLevel: string;
  selectedSize: string;
  systemGroup?: string;
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
  productId?: number;
};

export function buildCalculatorShareUrl(p: CalculatorShareUrlParams): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams();
  if (p.weight) params.set("w", p.weight);
  if (p.activityLevel) params.set("a", p.activityLevel);
  if (p.selectedSize) params.set("s", p.selectedSize);
  if (p.systemGroup) params.set("sg", p.systemGroup);
  if (p.compareBrand) params.set("cb", p.compareBrand);
  if (p.compareOwner) params.set("co", p.compareOwner);
  if (p.compareCalories) params.set("cc", p.compareCalories);
  if (p.comparePrice) params.set("cp", p.comparePrice);
  if (p.compareBagWeight) params.set("cw", p.compareBagWeight);
  if (p.productId != null) params.set("p", String(p.productId));
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}
