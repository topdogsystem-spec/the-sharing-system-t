// Registry of the six nutritional systems shown in the calculator carousel.
// Each entry maps a product_group (used by useSheetData) to display metadata
// and the fallback values the calculator uses when a size row is missing its
// own bag data. productId drives the fallback bag-weight table in
// calculateDailyCost (productId === 1 → All Life Stage's 8/20/40 lb bags).

export type NutritionalSystem = {
  group: string; // product_group in food_products
  name: string; // full display name
  shortName: string; // carousel label
  productId: number; // fallback bag-weight selector
  kcalCup: number; // default kcal/cup
  bagWeightLbs: number; // default small-bag weight (fallback)
  bagPrice: number; // default small-bag wholesale price (fallback)
};

export const NUTRITIONAL_SYSTEMS: NutritionalSystem[] = [
  {
    group: "all_life_stage",
    name: "All Life Stage Dog Food Nutritional System",
    shortName: "All Life Stage",
    productId: 1,
    kcalCup: 458,
    bagWeightLbs: 8,
    bagPrice: 41.34,
  },
  {
    group: "all_life_stage_grain_free",
    name: "All Life Stage Grain Free Nutritional System",
    shortName: "Grain Free",
    productId: 2,
    kcalCup: 501,
    bagWeightLbs: 6.6,
    bagPrice: 0,
  },
  {
    group: "small_breed_puppy",
    name: "Small Breed Puppy Food Nutritional System",
    shortName: "Small Breed Puppy",
    productId: 3,
    kcalCup: 469,
    bagWeightLbs: 6.6,
    bagPrice: 55.47,
  },
  {
    group: "large_breed_puppy",
    name: "Large Breed Puppy Food Nutritional System",
    shortName: "Large Breed Puppy",
    productId: 4,
    kcalCup: 407,
    bagWeightLbs: 6.6,
    bagPrice: 55.91,
  },
  {
    group: "weight_loss",
    name: "Weight Loss Dog Food Nutritional System",
    shortName: "Weight Loss",
    productId: 5,
    kcalCup: 330,
    bagWeightLbs: 6.6,
    bagPrice: 55.79,
  },
  {
    group: "lamb_rice",
    name: "Lamb and Rice Dog Food Nutritional System",
    shortName: "Lamb & Rice",
    productId: 6,
    kcalCup: 427,
    bagWeightLbs: 6.6,
    bagPrice: 0,
  },
];

export function getSystemByGroup(group: string): NutritionalSystem | undefined {
  return NUTRITIONAL_SYSTEMS.find((s) => s.group === group);
}
