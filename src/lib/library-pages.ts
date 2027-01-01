/**
 * The Pages library: shareable web pages a Sharing Plus member can send on
 * their own or mix into a bundle with videos. It holds the Dog Food Calculator
 * plus every published blog article (page id `blog:<slug>`).
 *
 * Page ids are stable — they are stored in `share_bundles.page_ids` and in the
 * favorites table, so renaming a page must never change its id.
 */

import {
  blogPageId,
  blogPostPath,
  isBlogPageId,
  type BlogPostSummary,
} from "@/lib/blog-types";

/** Pseudo-category name used for page favorites in the favorites table. */
export const PAGES_CATEGORY = "Pages";

/** A bundle holds at most this many items, videos and pages combined. */
export const MAX_BUNDLE_ITEMS = 4;

export type LibraryPage = {
  /** Stable id stored in bundles + favorites. Never reuse or rename. */
  id: string;
  title: string;
  /** One-line description shown on the card and on the shared page. */
  tagline: string;
  /** Route the page lives at. */
  href: string;
  /** Button label when opening this page from a shared link. */
  openLabel: string;
  /** Which glyph the card shows — the calculator or a blog article. */
  kind?: "calculator" | "blog";
  /** Cover image for a blog article (its header image). */
  imageUrl?: string | null;
};

export const libraryPages: LibraryPage[] = [
  {
    id: "calculator",
    title: "Dog Food Calculator",
    tagline: "Build a feeding plan and compare it to what they feed today.",
    href: "/calculator",
    openLabel: "Open the calculator",
    kind: "calculator",
  },
];

/** A published blog article as a Pages library card. */
export const blogPageToLibraryPage = (post: BlogPostSummary): LibraryPage => ({
  id: blogPageId(post.slug),
  title: post.title,
  tagline: post.excerpt || "Read the article.",
  href: blogPostPath(post.slug),
  openLabel: "Read the article",
  kind: "blog",
  imageUrl: post.headerImageUrl,
});

export const findLibraryPage = (id: string): LibraryPage | undefined =>
  libraryPages.find((p) => p.id === id);

/** True for a built-in page or a blog article (`blog:<slug>`). */
export const isLibraryPageId = (id: string): boolean =>
  Boolean(findLibraryPage(id)) || isBlogPageId(id);

/** Total items in a bundle — videos and pages share the same limit. */
export const bundleItemCount = (videoIds: string[], pageIds: string[]) =>
  videoIds.length + pageIds.length;

/** Human label for a bundle's contents, e.g. "2 videos + 1 page". */
export const bundleContentsLabel = (videoIds: string[], pageIds: string[]) => {
  const parts: string[] = [];
  if (videoIds.length)
    parts.push(`${videoIds.length} video${videoIds.length === 1 ? "" : "s"}`);
  if (pageIds.length)
    parts.push(`${pageIds.length} page${pageIds.length === 1 ? "" : "s"}`);
  return parts.join(" + ");
};
