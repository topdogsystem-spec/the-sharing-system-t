export type VideoItem = {
  /**
   * Unique, stable numeric ID for this placement in the library.
   * Assigned once and never reused — use it to reference a specific
   * video when deleting or re-categorizing. This is independent of the
   * YouTube `id` (the same YouTube clip can appear in more than one
   * category/sub-category, each with its own `num`).
   */
  num?: number;
  id: string;
  name?: string;
  isLandscape?: boolean;
  /**
   * Marks a special (non-YouTube) card. When set, the carousel renders a
   * custom component for this item instead of a normal video card. Used by
   * the admin-only "Testing" category to embed the calculator test page.
   */
  special?: "calculator";
};

export type SubCategory = {
  name: string;
  videos: VideoItem[];
};

export type Category = {
  badge: string;
  videos: VideoItem[];
  subCategories?: SubCategory[];
};

export const categories: Category[] = [
  {
    badge: "Furry Fans",
    videos: [
      { num: 2, id: "WcB4PTD4XJY", name: "Turkey Berry Treats" },
      { num: 3, id: "IbDtKbvsptk", name: "Bully Stick Treats" },
      { num: 4, id: "GlI5MoTnu-Q", name: "Canned Dog Food" },
      { num: 5, id: "7sJHEl66uwE", name: "Ugly Bone Treats" },
      { num: 6, id: "OWuidW7Bn-M", name: "Bully Stick Treats" },
    ],
  },
  {
    badge: "Real Experiences",
    videos: [
      { num: 7, id: "885a876PhN0", name: "Dog Food" },
      { num: 9, id: "DHfCCfu3tjM", name: "Dog Food" },
      { num: 10, id: "fZXYv5Po5RA", name: "Performance Dog Food" },
      { num: 11, id: "2p60kroeNHY", name: "Performance Dog Food" },
      { num: 12, id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
      { num: 8, id: "csFw5Yzb_qs", name: "Bully Stick Treats" },
      { num: 13, id: "nWk40E-5YGE", name: "Bee Clear Dental" },
      { num: 53, id: "-gukOE4ZPRk", name: "Companion Supplement" },
      { num: 54, id: "_-xbAa4RO0c", name: "Performance Dog Food" },
      { num: 56, id: "c8Za0ftw150", name: "Companion Supplement" },
      { num: 57, id: "EGPcGAPUMgE", name: "Canned Dog Food" },
      { num: 58, id: "fJxKc270ncE", name: "Companion Supplement" },
      { num: 59, id: "5DCqtJ57Asc", name: "Skin Care" },
      { num: 60, id: "ysiStQqOTFA", name: "Buffalo Lungs" },
    ],
    subCategories: [
      {
        name: "People",
        videos: [{ num: 59, id: "5DCqtJ57Asc", name: "Skin Care" }],
      },
      {
        name: "Pet Food",
        videos: [
          { num: 7, id: "885a876PhN0", name: "Dog Food" },
          { num: 9, id: "DHfCCfu3tjM", name: "Dog Food" },
          { num: 11, id: "2p60kroeNHY", name: "Performance Dog Food" },
          { num: 10, id: "fZXYv5Po5RA", name: "Performance Dog Food" },
          { num: 12, id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
          { num: 54, id: "_-xbAa4RO0c", name: "Performance Dog Food" },
          { num: 57, id: "EGPcGAPUMgE", name: "Canned Dog Food" },
        ],
      },
      {
        name: "Pet Treats",
        videos: [
          { num: 8, id: "csFw5Yzb_qs", name: "Bully Stick Treats" },
          { num: 60, id: "ysiStQqOTFA", name: "Buffalo Lungs" },
        ],
      },
      {
        name: "Pet Supplements",
        videos: [
          { num: 53, id: "-gukOE4ZPRk", name: "Companion Supplement" },
          { num: 56, id: "c8Za0ftw150", name: "Companion Supplement" },
          { num: 58, id: "fJxKc270ncE", name: "Companion Supplement" },
        ],
      },
      {
        name: "Pet Care",
        videos: [{ num: 13, id: "nWk40E-5YGE", name: "Bee Clear Dental" }],
      },
    ],
  },
  {
    badge: "Why Switch",
    videos: [
      { num: 49, id: "NBkt_t1TEOg", name: "Why Life's Abundance" },
      { num: 24, id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
      { num: 38, id: "o0xcXMqVnt8", name: "Canned Dog Food" },
      { num: 39, id: "ttjYpDNypVI", name: "Performance Dog Food" },
      { num: 40, id: "r89aGmk7o68", name: "Puppy Dog Food" },
      { num: 42, id: "UcaYBNeGU94", name: "Canned Cat Food" },
      { num: 43, id: "XemtqiAGcOA", name: "Dream Wild Dog Food" },
      { num: 47, id: "lGzSpiS8gRA", name: "All Stage Dog Food" },
      { num: 48, id: "QjfRMxnqOxg", name: "Weight Loss Dog Food" },
      { num: 51, id: "_sQx_94LpNo", name: "Dream Wild Cat Food" },
      { num: 23, id: "HZJqHataEiw", name: "Bee Clear Dental" },
      { num: 25, id: "nWk40E-5YGE", name: "Bee Clear Dental" },
      { num: 50, id: "qlvbfqK5ayA", name: "Bee Clear Dental" },
      { num: 21, id: "CasRQOQ2w2A", name: "Companion Supplement" },
      { num: 35, id: "6lSB4yDS8-g", name: "Core Body Spray" },
      { num: 36, id: "DEX9nNGH73Q", name: "Key West Body Spray" },
      { num: 37, id: "zd7woAsYdy4", name: "Companion Supplement" },
      { num: 41, id: "NuuwkCneg7k", name: "Bio Base Cleaners" },
      { num: 44, id: "tNqacUy1aX0", name: "Ear Care Formula" },
      { num: 45, id: "Q523e7G6bbs", name: "Wholesome Treats" },
      { num: 46, id: "_rb0E8CFMMk", name: "Firmtastic Digestive Health" },
      { num: 52, id: "YFSMfELMaeQ", name: "Bath Fresh Mist" },
      { num: 53, id: "-gukOE4ZPRk", name: "Companion Supplement" },
    ],
    subCategories: [
      {
        name: "People",
        videos: [
          { num: 35, id: "6lSB4yDS8-g", name: "Core Body Spray" },
          { num: 36, id: "DEX9nNGH73Q", name: "Key West Body Spray" },
        ],
      },
      {
        name: "Pet Food",
        videos: [
          { num: 49, id: "NBkt_t1TEOg", name: "Why Life's Abundance" },
          { num: 24, id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
          { num: 38, id: "o0xcXMqVnt8", name: "Canned Dog Food" },
          { num: 39, id: "ttjYpDNypVI", name: "Performance Dog Food" },
          { num: 40, id: "r89aGmk7o68", name: "Puppy Dog Food" },
          { num: 42, id: "UcaYBNeGU94", name: "Canned Cat Food" },
          { num: 43, id: "XemtqiAGcOA", name: "Dream Wild Dog Food" },
          { num: 47, id: "lGzSpiS8gRA", name: "All Stage Dog Food" },
          { num: 48, id: "QjfRMxnqOxg", name: "Weight Loss Dog Food" },
          { num: 51, id: "_sQx_94LpNo", name: "Dream Wild Cat Food" },
          { num: 46, id: "_rb0E8CFMMk", name: "Firmtastic Digestive Health" },
        ],
      },
      {
        name: "Pet Treats",
        videos: [{ num: 45, id: "Q523e7G6bbs", name: "Wholesome Treats" }],
      },
      {
        name: "Pet Supplements",
        videos: [
          { num: 21, id: "CasRQOQ2w2A", name: "Companion Supplement" },
          { num: 37, id: "zd7woAsYdy4", name: "Companion Supplement" },
        ],
      },
      {
        name: "Pet Care",
        videos: [
          { num: 23, id: "HZJqHataEiw", name: "Bee Clear Dental" },
          { num: 25, id: "nWk40E-5YGE", name: "Bee Clear Dental" },
          { num: 50, id: "qlvbfqK5ayA", name: "Bee Clear Dental" },
          { num: 41, id: "NuuwkCneg7k", name: "Bio Base Cleaners" },
          { num: 44, id: "tNqacUy1aX0", name: "Ear Care Formula" },
          { num: 52, id: "YFSMfELMaeQ", name: "Bath Fresh Mist" },
        ],
      },
    ],
  },
  {
    badge: "A Genuine Opportunity",
    videos: [
      { num: 33, id: "sLo2s83Fpc8", name: "Dennis Berardi" },
      { num: 49, id: "NBkt_t1TEOg", name: "Why Life's Abundance" },
    ],
  },
  {
    badge: "Pet Professional Corner",
    videos: [
      { num: 34, id: "DHfCCfu3tjM", name: "Dog Breeder" },
      { num: 61, id: "NHqXexC4TXA", name: "Dog Breeder" },
      { num: 63, id: "q9tYORJearA", name: "Dog Groomer" },
    ],
  },
  // Admin-only category for previewing in-progress features before they go
  // live to members. The category button + its cards are only rendered when
  // the signed-in user is an admin (see Index.tsx). The single item here is
  // a special calculator card — not a YouTube video — that opens a Sharing
  // Plus-style page featuring the Dog Food Advisor Calculator with the All
  // Life Stage Dog Food Nutritional System sizes selectable.
  {
    badge: "Testing",
    videos: [
      {
        num: 55,
        id: "calculator-all-life-stage",
        name: "Calculator Test — All Life Stage",
        special: "calculator",
      },
    ],
  },
];

/**
 * Resolve the stable `num` for a video placement from its category badge and
 * YouTube id. Used to label favorited videos (which are stored without `num`).
 * Returns the first matching placement's num, or undefined if not found.
 *
 * The badge is only a hint: a favorite saved from the Favorites or All Videos
 * view stores that pseudo badge, which matches no real category. In that case
 * the first placement of the video anywhere in the library supplies the number,
 * so a favorited card keeps the number it had in its own category.
 */
export const findVideoNum = (
  categoryBadge: string,
  youtubeId: string,
): number | undefined => {
  const numIn = (c: Category): number | undefined => {
    const inMain = c.videos.find((v) => v.id === youtubeId);
    if (inMain) return inMain.num;
    for (const sub of c.subCategories ?? []) {
      const inSub = sub.videos.find((v) => v.id === youtubeId);
      if (inSub) return inSub.num;
    }
    return undefined;
  };

  for (const c of categories) {
    if (c.badge !== categoryBadge) continue;
    const num = numIn(c);
    if (num != null) return num;
  }

  for (const c of categories) {
    const num = numIn(c);
    if (num != null) return num;
  }
  return undefined;
};

/**
 * Resolve the full `VideoItem` for a YouTube id — the first matching
 * placement across all categories/subcategories. Useful for reading
 * per-video flags like `isLandscape` on the public video page.
 * Returns undefined when no placement matches.
 */
export const findVideoItem = (youtubeId: string): VideoItem | undefined => {
  for (const c of categories) {
    const inMain = c.videos.find((v) => v.id === youtubeId);
    if (inMain) return inMain;
    for (const sub of c.subCategories ?? []) {
      const inSub = sub.videos.find((v) => v.id === youtubeId);
      if (inSub) return inSub;
    }
  }
  return undefined;
};

/**
 * Every distinct YouTube id that appears anywhere in the library (across all
 * categories and subcategories). Used to determine whether a member has
 * watched the entire library.
 */
export const getAllDistinctVideoIds = (): string[] => {
  const ids = new Set<string>();
  for (const c of categories) {
    for (const v of c.videos) if (!v.special) ids.add(v.id);
    for (const sub of c.subCategories ?? []) {
      for (const v of sub.videos) if (!v.special) ids.add(v.id);
    }
  }
  return Array.from(ids);
};

/**
 * Reorder a list of videos so that every video sharing the same title is
 * placed next to its siblings, while keeping the first-occurrence group
 * order (and the original order within each group). Used by the carousel
 * so duplicate-titled placements read as a single cluster instead of being
 * scattered across the row. Falls back to the YouTube id when a video has
 * no name, so unnamed placements are never merged with named ones.
 */
export const groupByTitle = <T extends { name?: string; id: string }>(
  videos: T[],
): T[] => {
  const groups = new Map<string, T[]>();
  const order: string[] = [];
  for (const v of videos) {
    const key = (v.name ?? v.id).trim().toLowerCase() || v.id;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(v);
  }
  return order.flatMap((k) => groups.get(k)!);
};

/**
 * Resolve the human-readable name for a video from its YouTube id.
 * Searches every category and subcategory for a matching placement and
 * returns the first `name` found. Falls back to the `youtubeId` itself
 * when no placement matches (e.g. a video that was deleted from the
 * library but still has analytics rows).
 */
export const findVideoName = (youtubeId: string): string => {
  for (const c of categories) {
    const inMain = c.videos.find((v) => v.id === youtubeId);
    if (inMain?.name) return inMain.name;
    for (const sub of c.subCategories ?? []) {
      const inSub = sub.videos.find((v) => v.id === youtubeId);
      if (inSub?.name) return inSub.name;
    }
  }
  return youtubeId;
};
