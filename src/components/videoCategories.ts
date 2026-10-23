export type VideoItem = {
  id: string;
  name?: string;
  isLandscape?: boolean;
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
      { id: "44GC9eP1LlU", name: "All Stage Dog Food" },
      { id: "WcB4PTD4XJY", name: "Turkey Berry Treats" },
      { id: "IbDtKbvsptk", name: "Bully Stick Treats" },
      { id: "GlI5MoTnu-Q", name: "Canned Dog Food" },
      { id: "7sJHEl66uwE", name: "Ugly Bone Treats" },
      { id: "OWuidW7Bn-M", name: "Bully Stick Treats" },
    ],
  },
  {
    badge: "Real Experiences",
    videos: [
      { id: "885a876PhN0", name: "Dog Food" },
      { id: "csFw5Yzb_qs", name: "Bully Stick Treats" },
      { id: "DHfCCfu3tjM", name: "Dog Food" },
      { id: "fZXYv5Po5RA", name: "Performance Dog Food" },
      { id: "2p60kroeNHY", name: "Performance Dog Food" },
      { id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
      { id: "nWk40E-5YGE", name: "Bee Clear" },
    ],
    subCategories: [
      { name: "People", videos: [] },
      {
        name: "Pet Food",
        videos: [
          { id: "885a876PhN0", name: "Dog Food" },
          { id: "DHfCCfu3tjM", name: "Dog Food" },
          { id: "2p60kroeNHY", name: "Performance Dog Food" },
          { id: "fZXYv5Po5RA", name: "Performance Dog Food" },
          { id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
        ],
      },
      {
        name: "Pet Treats",
        videos: [{ id: "csFw5Yzb_qs", name: "Bully Stick Treats" }],
      },
      { name: "Pet Supplements", videos: [] },
      {
        name: "Pet Care",
        videos: [{ id: "nWk40E-5YGE", name: "Bee Clear" }],
      },
    ],
  },
  {
    badge: "Why Switch",
    videos: [
      { id: "CasRQOQ2w2A", name: "Companion Supplement" },
      { id: "0w2XrMyneOI", name: "Companion Supplement" },
      { id: "HZJqHataEiw", name: "Bee Clear" },
      { id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" },
      { id: "nWk40E-5YGE", name: "Bee Clear" },
      { id: "ef_McA4vbvk", name: "Performance Dog Food" },
      { id: "8wgVmVqEcSE", name: "Dream Wild Dog Food" },
      { id: "Tlb6MVsKJZE", name: "Key West Spray" },
    ],
    subCategories: [
      { name: "People", videos: [] },
      {
        name: "Pet Food",
        videos: [{ id: "Kfzng8xSSRI", name: "Dream Wild Dog Food" }],
      },
      { name: "Pet Treats", videos: [] },
      {
        name: "Pet Supplements",
        videos: [{ id: "CasRQOQ2w2A", name: "New mom has peace of mind" }],
      },
      {
        name: "Pet Care",
        videos: [
          { id: "HZJqHataEiw", name: "Bee Clear" },
          { id: "nWk40E-5YGE", name: "Bee Clear" },
        ],
      },
    ],
  },
  {
    badge: "A Genuine Opportunity",
    videos: [{ id: "sLo2s83Fpc8", name: "Dennis Berardi" }],
  },
  {
    badge: "Pet Professional Corner",
    videos: [{ id: "DHfCCfu3tjM", name: "Dog Breeder" }],
  },
];
