// Registry of the six nutritional systems shown in the calculator carousel.
// Each entry maps a product_group (used by useSheetData) to display metadata
// and the fallback values the calculator uses when a size row is missing its
// own bag data. productId drives the fallback bag-weight table in
// calculateDailyCost (productId === 1 → All Life Stage's 8/20/40 lb bags).
//
// Each system starts with 3 slides. More slides (photos/videos) can be added
// per system over time by appending to the `slides` array.

export type CarouselMediaItem = {
  id: string;
  title: string; // e.g. "Product Photo", "Ingredients", "Companion Supplement"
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
      {
        id: "als-1",
        title: "All Stage Food",
        type: "image",
        url: "https://vibe.filesafe.space/1792775932784238553/attachments/4e482042-80b7-4562-8aa5-717d57bdaef7.jpg",
      },
      { id: "als-2", title: "Ingredients", type: "image" },
      { id: "als-3", title: "Companion Supplement", type: "image" },
    ],
  },
  {
    group: "small_breed_puppy",
    name: "Small Breed Puppy Food Nutritional System",
    shortName: "Small Puppy",
    productId: 3,
    kcalCup: 469,
    bagWeightLbs: 6.6,
    bagPrice: 55.47,
    slides: [
      {
        id: "sbp-1",
        title: "Small Breed Puppy",
        type: "image",
        url: "https://vibe.filesafe.space/1792775932784238553/attachments/8ac4b999-cafd-4f28-b14e-66f1abbf990a.jpg",
      },
      { id: "sbp-2", title: "Ingredients", type: "image" },
      { id: "sbp-3", title: "Companion Supplement", type: "image" },
    ],
  },
  {
    group: "large_breed_puppy",
    name: "Large Breed Puppy Food Nutritional System",
    shortName: "Large Puppy",
    productId: 4,
    kcalCup: 407,
    bagWeightLbs: 6.6,
    bagPrice: 55.91,
    slides: [
      {
        id: "lbp-1",
        title: "Large Breed Puppy",
        type: "image",
        url: "https://vibe.filesafe.space/1792775932784238553/attachments/9302bc92-545e-443c-bf85-55125874692a.jpg",
      },
      { id: "lbp-2", title: "Ingredients", type: "image" },
      { id: "lbp-3", title: "Companion Supplement", type: "image" },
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
      {
        id: "gf-1",
        title: "All Life Stage Grain Free Dog Food",
        type: "image",
        url: "https://vibe.filesafe.space/1792775932784238553/attachments/beec31c2-e9ef-4ec2-bf01-5ee77adc4f47.webp",
      },
      { id: "gf-2", title: "Ingredients", type: "image" },
      { id: "gf-3", title: "Companion Supplement", type: "image" },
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
      {
        id: "lr-1",
        title: "Lamb Meal & Brown Rice Recipe Dog Food",
        type: "image",
        url: "https://vibe.filesafe.space/1792775932784238553/attachments/dbf98877-3c0a-4073-a6ac-2cb09ff49f10.webp",
      },
      { id: "lr-2", title: "Ingredients", type: "image" },
      { id: "lr-3", title: "Companion Supplement", type: "image" },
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
      {
        id: "wl-1",
        title: "Adult Weight Loss Dog Food",
        type: "image",
        url: "https://vibe.filesafe.space/1792775932784238553/attachments/c5027320-6aa2-4450-86a1-77fbdd6937e0.jpg",
      },
      { id: "wl-2", title: "Ingredients", type: "image" },
      { id: "wl-3", title: "Companion Supplement", type: "image" },
    ],
  },
];

export function getSystemByGroup(
  group?: string,
): NutritionalSystem | undefined {
  if (!group) return undefined;
  return NUTRITIONAL_SYSTEMS.find((s) => s.group === group);
}

export function normalizeSystemGroup(raw?: string): string {
  if (!raw) return "all_life_stage";
  const direct = getSystemByGroup(raw);
  if (direct) return direct.group;
  const match = NUTRITIONAL_SYSTEMS.find(
    (s) =>
      s.group.toLowerCase() === raw.toLowerCase() ||
      s.name.toLowerCase() === raw.toLowerCase() ||
      s.shortName.toLowerCase() === raw.toLowerCase() ||
      raw.toLowerCase().includes(s.shortName.toLowerCase()) ||
      s.name.toLowerCase().includes(raw.toLowerCase()),
  );
  return match?.group ?? "all_life_stage";
}
