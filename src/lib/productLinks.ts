/**
 * Life's Abundance product links for individual video pages.
 *
 * Each video represents a different LA product, so the Buy Now button needs a
 * different product URL per video. The rep's affiliate (realname) ID is always
 * appended as `?realname=<id>` so the rep is credited for the purchase.
 *
 * Until a per-video product URL is provided, Buy Now falls back to the LA home
 * page (still credit-bearing via the rep's ID). Add entries here as product
 * URLs are supplied — keyed by YouTube video id.
 */

/** Default LA home page (credit-bearing once the rep ID is appended). */
export const LA_HOME_URL = "https://lifesabundance.com/Home.aspx";

/**
 * Per-video product URLs. Keyed by YouTube video id.
 * Add a row here for each video once you have its LA product page URL.
 * Example:
 *   "o0xcXMqVnt8": "https://lifesabundance.com/products/CannedDogFood.aspx",
 */
export const PRODUCT_URLS: Record<string, string> = {
  // Video #2 — Turkey Berry Treats (Grain-Free Treats)
  WcB4PTD4XJY:
    "https://lifesabundance.com/Category/Products/Dogs/Treats/GrainFreeTreat.aspx",
  // Videos #3, #6, #8 — Bully Stick Treats
  IbDtKbvsptk: "https://lifesabundance.com/General/BullySticks.aspx",
  "OWuidW7Bn-M": "https://lifesabundance.com/General/BullySticks.aspx",
  csFw5Yzb_qs: "https://lifesabundance.com/General/BullySticks.aspx",
  // Video #5 — Ugly Bone Treats
  "7sJHEl66uwE":
    "https://lifesabundance.com/Category/Products/Dogs/Treats/UglyBones.aspx",
  // Videos #4, #7, #9, #38, #40, #42 — Dog Food
  "GlI5MoTnu-Q": "https://lifesabundance.com/Category/DogFood.aspx",
  "885a876PhN0": "https://lifesabundance.com/Category/DogFood.aspx",
  DHfCCfu3tjM: "https://lifesabundance.com/Category/DogFood.aspx",
  o0xcXMqVnt8: "https://lifesabundance.com/Category/DogFood.aspx",
  r89aGmk7o68: "https://lifesabundance.com/Category/DogFood.aspx",
  UcaYBNeGU94: "https://lifesabundance.com/Category/DogFood.aspx",
  // Videos #10, #11, #39, #54 — Performance Dog Food
  fZXYv5Po5RA:
    "https://lifesabundance.com/Pets/LifesAbundance/PerformanceRecipe.aspx",
  "2p60kroeNHY":
    "https://lifesabundance.com/Pets/LifesAbundance/PerformanceRecipe.aspx",
  ttjYpDNypVI:
    "https://lifesabundance.com/Pets/LifesAbundance/PerformanceRecipe.aspx",
  // Video #54 — Performance Dog Food (same product page as video #39)
  "_-xbAa4RO0c":
    "https://lifesabundance.com/Pets/LifesAbundance/PerformanceRecipe.aspx",
  // Videos #12, #24, #43 — Dream Wild Freeze-Dried Dog Food
  Kfzng8xSSRI: "https://lifesabundance.com/Pets/Dreamwild/Dog/FreezeDried.aspx",
  XemtqiAGcOA: "https://lifesabundance.com/Pets/Dreamwild/Dog/FreezeDried.aspx",
  // Videos #13, #25 — Bee Clear Dental (nWk40E-5YGE)
  "nWk40E-5YGE":
    "https://lifesabundance.com/Category/Products/Dogs/PetCare/BeeClear.aspx",
  // Video #23 — Bee Clear Dental (HZJqHataEiw)
  HZJqHataEiw:
    "https://lifesabundance.com/Category/Products/Dogs/PetCare/BeeClear.aspx",
  // Video #50 — Bee Clear Dental (qlvbfqK5ayA)
  qlvbfqK5ayA:
    "https://lifesabundance.com/Category/Products/Dogs/PetCare/BeeClear.aspx",
  // Video #47 — All Stage Dog Food (Life's Abundance Dog Food)
  lGzSpiS8gRA:
    "https://lifesabundance.com/Pets/LifesAbundance/LifesAbundanceDog.aspx",
  // Video #48 — Weight Loss Dog Food
  QjfRMxnqOxg:
    "https://lifesabundance.com/Pets/LifesAbundance/WeightLossDogFood.aspx",
  // Video #57 — Canned Dog Food (same product page as video #38)
  EGPcGAPUMgE: "https://lifesabundance.com/Category/DogFood.aspx",
  // Video #49 — Why Life's Abundance (home page)
  NBkt_t1TEOg: "https://lifesabundance.com/Home.aspx",
  // Video #51 — Dream Wild Cat Food (Salmon & Trout)
  _sQx_94LpNo: "https://lifesabundance.com/Pets/Dreamwild/Cat/SalmonTrout.aspx",
  // Videos #21, #37, #53, #56, #58 — Companion Supplement
  CasRQOQ2w2A:
    "https://lifesabundance.com/Pets/Supplements/CompanionSupplements.aspx",
  zd7woAsYdy4:
    "https://lifesabundance.com/Pets/Supplements/CompanionSupplements.aspx",
  "-gukOE4ZPRk":
    "https://lifesabundance.com/Pets/Supplements/CompanionSupplements.aspx",
  c8Za0ftw150:
    "https://lifesabundance.com/Pets/Supplements/CompanionSupplements.aspx",
  fJxKc270ncE:
    "https://lifesabundance.com/Pets/Supplements/CompanionSupplements.aspx",
  // Videos #35, #59 — Core Body Spray (Balanced Axis)
  "6lSB4yDS8-g": "https://lifesabundance.com/BalancedAxis/CoreSpray.aspx",
  "5DCqtJ57Asc": "https://lifesabundance.com/BalancedAxis/CoreSpray.aspx",
  // Video #36 — Key West Body Spray (Balanced Axis)
  DEX9nNGH73Q: "https://lifesabundance.com/BalancedAxis/KeyWestSpray.aspx",
  // Video #41 — Bio Base Cleaners
  NuuwkCneg7k: "https://lifesabundance.com/Category/Cleaning.aspx",
  // Video #44 — Ear Care Formula
  tNqacUy1aX0:
    "https://lifesabundance.com/Category/Products/Dogs/PetCare/EarCare.aspx",
  // Video #45 — Wholesome Treats (Dog Treats)
  Q523e7G6bbs: "https://lifesabundance.com/Pets/Treats/DogTreats.aspx",
  // Video #46 — Firmtastic Digestive Health (Dog Food)
  _rb0E8CFMMk: "https://lifesabundance.com/Category/DogFood.aspx",
  // Video #33 — Dennis Berardi (Opportunity)
  sLo2s83Fpc8: "https://lifesabundance.com/Opportunity/Opportunity.aspx",
  // Video #52 — Bath Fresh Mist
  YFSMfELMaeQ:
    "https://lifesabundance.com/Category/Products/Dogs/PetCare/BathFreshMist.aspx",
  // Video #60 — Buffalo Lungs (same product page as video #45)
  ysiStQqOTFA: "https://lifesabundance.com/Pets/Treats/DogTreats.aspx",
  // Video #61 — Dog Breeder (same product page as video #34)
  NHqXexC4TXA: "https://lifesabundance.com/Category/DogFood.aspx",
  // Video #63 — Dog Groomer (same product page as video #36)
  q9tYORJearA: "https://lifesabundance.com/BalancedAxis/KeyWestSpray.aspx",
};

/**
 * Resolve the product URL for a given YouTube video id, falling back to the
 * LA home page when no specific product URL is configured yet.
 */
export function getProductUrl(youtubeId: string): string {
  return PRODUCT_URLS[youtubeId] ?? LA_HOME_URL;
}

/**
 * The link actually used for a video: a link edited on the Super Admin page
 * wins, otherwise the built-in default above applies.
 */
export function resolveProductUrl(
  youtubeId: string,
  overrides?: Record<string, string> | null,
): string {
  const edited = overrides?.[youtubeId]?.trim();
  return edited || getProductUrl(youtubeId);
}

/**
 * Whether a video has a real product page assigned — either a built-in default
 * or a link edited on the Super Admin page. The library card colors its number
 * blue when this is true and gray when the video still falls back to the LA
 * home page, so an edited link must count even without a built-in default.
 */
export function hasProductLink(
  youtubeId: string,
  overrides?: Record<string, string> | null,
): boolean {
  return Boolean(overrides?.[youtubeId]?.trim() || PRODUCT_URLS[youtubeId]);
}

/**
 * Build a credit-bearing Buy Now URL for a video + rep affiliate id.
 *
 * The rep's `realname` id (e.g. "10037947") is appended as a query param so
 * Life's Abundance credits the sale to that rep. If the rep has not entered an
 * affiliate id yet, the link is returned without one (uncerdited) — the video
 * page shows a notice prompting them to add their ID on their profile.
 */
export function buildBuyNowUrl(
  youtubeId: string,
  affiliateId?: string | null,
  overrides?: Record<string, string> | null,
): string {
  const base = resolveProductUrl(youtubeId, overrides);
  if (!affiliateId) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}realname=${encodeURIComponent(affiliateId)}`;
}

/**
 * Build a credit-bearing Life's Abundance link for a blog article's Shop Now
 * button. The article's own product page wins; without one it falls back to
 * the LA home page (still credit-bearing via the rep's ID).
 */
export function buildProductLinkUrl(
  productUrl: string | null | undefined,
  affiliateId?: string | null,
): string {
  const base = productUrl?.trim() || LA_HOME_URL;
  if (!affiliateId) return base;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}realname=${encodeURIComponent(affiliateId)}`;
}

const LA_HOST_RE = /(^|\.)lifesabundance\.com$/i;

/** Whether a URL points at a Life's Abundance page (any subdomain). */
export function isLifesAbundanceUrl(url: string): boolean {
  try {
    return LA_HOST_RE.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Attach the rep's `realname` id to a URL so Life's Abundance credits them.
 * Any `realname` already on the link is replaced, never duplicated.
 */
export function withAffiliateId(
  url: string,
  affiliateId?: string | null,
): string {
  if (!affiliateId) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("realname", affiliateId);
    return parsed.toString();
  } catch {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}realname=${encodeURIComponent(affiliateId)}`;
  }
}

const ANCHOR_OPEN_RE = /<a\b([^>]*)>/gi;
const HREF_ATTR_RE = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

const decodeAttr = (value: string) => value.replace(/&amp;/g, "&");
const encodeAttr = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/**
 * Rewrite the Life's Abundance links inside an article's rich-text body so
 * they carry the sharing member's rep id — the same credit the Shop Now and
 * Learn More buttons give. Every other link is left untouched, and links open
 * in a new tab so the reader keeps their place in the article.
 */
export function creditLifesAbundanceLinks(
  html: string,
  affiliateId?: string | null,
): string {
  if (!html || !affiliateId) return html;
  return html.replace(ANCHOR_OPEN_RE, (match, attrs: string) => {
    const hrefMatch = attrs.match(HREF_ATTR_RE);
    if (!hrefMatch) return match;
    const href = decodeAttr(hrefMatch[1] ?? hrefMatch[2] ?? "");
    if (!isLifesAbundanceUrl(href)) return match;
    const credited = withAffiliateId(href, affiliateId);
    let next = attrs.replace(
      hrefMatch[0],
      () => `href="${encodeAttr(credited)}"`,
    );
    if (!/\btarget\s*=/i.test(next)) next = `${next} target="_blank"`;
    return `<a${next}>`;
  });
}

/**
 * Build the public share link for a video, carrying an opaque share token as
 * `?t=<token>` (never the raw affiliate id). The video page resolves the token
 * server-side to the sharing rep's affiliate id, so credit follows the link
 * without exposing a guessable id that a non-entitled rep could swap in.
 *
 * The share origin is the current site (so the prospect lands on our branded,
 * mobile-optimized video page). On the client, pass `window.location.origin`.
 */
export function buildShareUrl(
  youtubeId: string,
  origin: string,
  token?: string | null,
): string {
  const path = `/v/${youtubeId}`;
  if (!token) return `${origin}${path}`;
  return `${origin}${path}?t=${encodeURIComponent(token)}`;
}

/**
 * Build the public share link for a multi-video bundle, carrying an opaque
 * share-bundle token as `/b/<token>` (never the raw affiliate id). The bundle
 * page resolves the token server-side to the sharing rep's affiliate id, so
 * credit follows the link without exposing a guessable id.
 */
export function buildBundleShareUrl(token: string, origin: string): string {
  return `${origin}/b/${encodeURIComponent(token)}`;
}
