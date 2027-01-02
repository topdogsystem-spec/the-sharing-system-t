// Client-safe types and helpers for blog articles.
//
// A blog article is a shareable page in the Pages library: its page id is
// `blog:<slug>`, so it rides the same bundle plumbing as the calculator
// (share_bundles.page_ids, favorites, contact history).

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  headerImageUrl: string | null;
  body: string;
  productUrl: string | null;
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
};

/** What the Pages library card needs — no body. */
export type BlogPostSummary = {
  slug: string;
  title: string;
  excerpt: string;
  headerImageUrl: string | null;
  createdAt: string;
};

export const BLOG_PAGE_PREFIX = "blog:";
export const BLOG_SLUG_MAX = 80;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The Pages library id for a blog article. */
export const blogPageId = (slug: string) => `${BLOG_PAGE_PREFIX}${slug}`;

export const isBlogPageId = (id: string) =>
  id.startsWith(BLOG_PAGE_PREFIX) && id.length > BLOG_PAGE_PREFIX.length;

/** The slug behind a `blog:<slug>` page id, or null for any other id. */
export const blogSlugFromPageId = (id: string): string | null =>
  isBlogPageId(id) ? id.slice(BLOG_PAGE_PREFIX.length) : null;

/**
 * Swap one page id for another inside a list of page ids. Used when an
 * article's slug — and so its `blog:<slug>` page id — changes: every share
 * link and favorite that already points at the article is moved onto the new
 * id, so editing an article never breaks a link that was already sent.
 */
export const replacePageId = (
  pageIds: string[],
  oldId: string,
  newId: string,
): string[] => pageIds.map((id) => (id === oldId ? newId : id));

/**
 * The subset of `slugs` that a bundle's page ids actually carry. A public read
 * of an article is only allowed for a link that carries it, so this is the
 * check that keeps an article from being read by guessing its address.
 */
export const slugsCarriedByBundle = (
  pageIds: string[],
  slugs: string[],
): string[] => {
  const carried = new Set(
    pageIds
      .map(blogSlugFromPageId)
      .filter((slug): slug is string => Boolean(slug)),
  );
  return slugs.filter((slug) => carried.has(slug));
};

export const isValidBlogSlug = (slug: string) =>
  slug.length > 0 && slug.length <= BLOG_SLUG_MAX && SLUG_RE.test(slug);

/** "Why Fresh Food Matters" → "why-fresh-food-matters". */
export const slugifyTitle = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, BLOG_SLUG_MAX)
    .replace(/-+$/g, "");

/** Public path of an article. */
export const blogPostPath = (slug: string) => `/blog/${slug}`;
