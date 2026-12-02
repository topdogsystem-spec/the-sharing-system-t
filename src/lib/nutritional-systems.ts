// Registry of the six nutritional systems shown in the calculator carousel.
// Each entry maps a product_group (used by useSheetData) to display metadata
// and the fallback values the calculator uses when a size row is missing its
// own bag data. productId drives the fallback bag-weight table in
// calculateDailyCost (productId === 1 → All Life Stage's 8/20/40 lb bags).

export type CarouselMediaItem = {
  id: string;
  title: string; // e.g. "Product Photo", "Ingredients", "Companion Supplement", "Digestibility", "Beyond the Bowl"
  type: "image" | "video";
  url?: string;
  youtubeId?: string;
};

export type NutritionalSystem = {
  group: string; // product_group in food_products
  name: string; // full display name
  shortName: string; // navigation button label
  productId: number; // fallback bag-weight selector
  kcalCup: number; // default kcal/cup
  bagWeightLbs: number; // default small-bag weight (fallback)
  bagPrice: number; // default small-bag wholesale price (fallback)
  slides?: CarouselMediaItem[]; // per-system slides (photos/videos)
};

export const NUTRITIONAL_SYSTEMS: NutritionalSystem[] = [
  {
    group: "all_life_stage",
    name: "All Life Stage Dog Food Nutritional System",
    shortName: "All Stage Food",
    productId: 1,
    kcalCup: 458,
    bagWeightLbs: 8,
    bagPrice: 41.34,
    slides: [
      { id: "als-1", title: "All Stage Food", type: "image" },
      { id: "als-2", title: "Ingredients", type: "image" },
      { id: "als-3", title: "Companion Supplement", type: "image" },
      { id: "als-4", title: "Digestibility", type: "image" },
      { id: "als-5", title: "Beyond the Bowl", type: "image" },
    ],
  },
  {
    group: "small_breed_puppy",
    name: "Small Breed Puppy Food Nutritional System",
    shortName: "Small Breed Puppy",
    productId: 3,
    kcalCup: 469,
    bagWeightLbs: 6.6,
    bagPrice: 55.47,
    slides: [
      { id: "sbp-1", title: "Small Breed Puppy", type: "image" },
      { id: "sbp-2", title: "Ingredients", type: "image" },
      { id: "sbp-3", title: "Companion Supplement", type: "image" },
      { id: "sbp-4", title: "Healthy Growth", type: "image" },
    ],
  },
  {
    group: "large_breed_puppy",
    name: "Large Breed Puppy Food Nutritional System",
    shortName: "Large Breed Puppy",
    productId: 4,
    kcalCup: 407,
    bagWeightLbs: 6.6,
    bagPrice: 55.91,
    slides: [
      { id: "lbp-1", title: "Large Breed Puppy", type: "image" },
      { id: "lbp-2", title: "Ingredients", type: "image" },
      { id: "lbp-3", title: "Companion Supplement", type: "image" },
      { id: "lbp-4", title: "Digestibility", type: "image" },
      { id: "lbp-5", title: "Beyond the Bowl", type: "image" },
    ],
  },
  {
    group: "all_life_stage_grain_free",
    name: "All Life Stage Grain Free Nutritional System",
    shortName: "Grain Free",
    productId: 2,
    kcalCup: 501,
    bagWeightLbs: 6.6,
    bagPrice: 0,
    slides: [
      { id: "gf-1", title: "Grain Free Food", type: "image" },
      { id: "gf-2", title: "Ingredients", type: "image" },
      { id: "gf-3", title: "Companion Supplement", type: "image" },
      { id: "gf-4", title: "Digestibility", type: "image" },
    ],
  },
  {
    group: "lamb_rice",
    name: "Lamb and Rice Dog Food Nutritional System",
    shortName: "Lamb & Rice",
    productId: 6,
    kcalCup: 427,
    bagWeightLbs: 6.6,
    bagPrice: 0,
    slides: [
      { id: "lr-1", title: "Lamb & Rice Food", type: "image" },
      { id: "lr-2", title: "Ingredients", type: "image" },
      { id: "lr-3", title: "Companion Supplement", type: "image" },
      { id: "lr-4", title: "Gentle Digestion", type: "image" },
    ],
  },
  {
    group: "weight_loss",
    name: "Weight Loss Dog Food Nutritional System",
    shortName: "Weight Loss",
    productId: 5,
    kcalCup: 330,
    bagWeightLbs: 6.6,
    bagPrice: 55.79,
    slides: [
      { id: "wl-1", title: "Weight Loss Food", type: "image" },
      { id: "wl-2", title: "Ingredients", type: "image" },
      { id: "wl-3", title: "Companion Supplement", type: "image" },
      { id: "wl-4", title: "Calorie Control", type: "image" },
    ],
  },
];

export function getSystemByGroup(group: string): NutritionalSystem | undefined {
  return NUTRITIONAL_SYSTEMS.find((s) => s.group === group);
}
