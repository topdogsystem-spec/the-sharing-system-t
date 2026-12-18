/**
 * Runtime (length) of every video in the library, in seconds, keyed by YouTube
 * id. Read once from YouTube's player metadata and stored here so the library
 * cards can show a length instantly — no network call, no layout shift.
 *
 * A video that is added to `videoCategories.ts` without an entry here still
 * works: the card falls back to `getVideoDuration` (a server function) and
 * fills the length in once it resolves. Keep this map updated when adding
 * videos so the length is there on first paint.
 */
export const VIDEO_DURATIONS: Record<string, number> = {
  WcB4PTD4XJY: 21, // Turkey Berry Treats
  "GlI5MoTnu-Q": 22, // Canned Dog Food
  IbDtKbvsptk: 23, // Bully Stick Treats
  "OWuidW7Bn-M": 28, // Bully Stick Treats
  csFw5Yzb_qs: 30, // Bully Stick Treats
  HZJqHataEiw: 30, // Bee Clear Dental
  "7sJHEl66uwE": 32, // Ugly Bone Treats
  CasRQOQ2w2A: 32, // Companion Supplement
  fJxKc270ncE: 34, // Companion Supplement
  "885a876PhN0": 36, // Dog Food
  "-gukOE4ZPRk": 38, // Companion Supplement
  o0xcXMqVnt8: 40, // Canned Dog Food
  fZXYv5Po5RA: 41, // Performance Dog Food
  EGPcGAPUMgE: 41, // Canned Dog Food
  UcaYBNeGU94: 42, // Canned Cat Food
  NuuwkCneg7k: 42, // Bio Base Cleaners
  r89aGmk7o68: 46, // Puppy Dog Food
  "_-xbAa4RO0c": 49, // Performance Dog Food
  "2p60kroeNHY": 61, // Performance Dog Food
  tNqacUy1aX0: 71, // Ear Care Formula
  _rb0E8CFMMk: 74, // Firmtastic Digestive Health
  "nWk40E-5YGE": 76, // Bee Clear Dental
  c8Za0ftw150: 84, // Companion Supplement
  NBkt_t1TEOg: 87, // Why Life's Abundance
  Q523e7G6bbs: 87, // Wholesome Treats
  ttjYpDNypVI: 93, // Performance Dog Food
  XemtqiAGcOA: 93, // Dream Wild Dog Food
  NHqXexC4TXA: 96, // Dog Breeder
  QjfRMxnqOxg: 107, // Weight Loss Dog Food
  Kfzng8xSSRI: 110, // Dream Wild Dog Food
  DHfCCfu3tjM: 114, // Dog Food
  DEX9nNGH73Q: 117, // Key West Body Spray
  ysiStQqOTFA: 119, // Buffalo Lungs
  "6lSB4yDS8-g": 122, // Core Body Spray
  YFSMfELMaeQ: 141, // Bath Fresh Mist
  qlvbfqK5ayA: 144, // Bee Clear Dental
  zd7woAsYdy4: 153, // Companion Supplement
  _sQx_94LpNo: 155, // Dream Wild Cat Food
  lGzSpiS8gRA: 199, // All Stage Dog Food
  "5DCqtJ57Asc": 200, // Skin Care
  q9tYORJearA: 277, // Dog Groomer
  sLo2s83Fpc8: 486, // Dennis Berardi
};

/** Known length for a video, or null when it isn't in the map yet. */
export const getStaticVideoDuration = (youtubeId: string): number | null =>
  VIDEO_DURATIONS[youtubeId] ?? null;

/**
 * Formats a length in seconds the way YouTube does: `0:21`, `1:59`, `1:02:05`.
 * Returns null for a missing/zero length so callers can skip rendering.
 */
export const formatVideoDuration = (
  seconds: number | null | undefined,
): string | null => {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(secs)}`
    : `${minutes}:${pad(secs)}`;
};
