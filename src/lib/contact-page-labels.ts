// Labels for the pages carried by a send in the contact manager's Share Stats.
//
// A bundle's page ids are either a built-in Pages library page (`calculator`)
// or a blog article (`blog:<slug>`). An article's title lives in the database,
// not in the client bundle, so the server hands the titles it looked up along
// with the send; anything it could not resolve falls back to a title built from
// the slug. Titles are abbreviated for the narrow bundle-contents column.

import { blogSlugFromPageId } from "./blog-types";
import { findLibraryPage } from "./library-pages";

export type ContactPageKind = "calculator" | "blog" | "page";

export type ContactPageLabel = {
  id: string;
  title: string;
  kind: ContactPageKind;
};

/** Longest title the bundle-contents column shows before it is cut short. */
export const CONTACT_PAGE_TITLE_MAX = 26;

/** "why-fresh-food-matters" → "Why fresh food matters" (fallback only). */
export const titleFromBlogSlug = (slug: string): string => {
  const words = slug.replace(/-+/g, " ").trim();
  if (!words) return "Blog article";
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * Shorten a title to fit a narrow column, cutting at a word boundary where one
 * is available so the result still reads as words rather than a chopped word.
 */
export const abbreviateTitle = (
  title: string,
  max = CONTACT_PAGE_TITLE_MAX,
): string => {
  const clean = title.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  // Prefer a word boundary, unless that would throw away most of the title.
  const base = lastSpace >= Math.floor(max / 2) ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s,.;:!?–—-]+$/, "")}…`;
};

/**
 * What one page id in a send should read as: the calculator, a blog article
 * (by its saved title when the server found it), or any other library page.
 */
export const contactPageLabel = (
  id: string,
  titles?: Record<string, string> | null,
): ContactPageLabel => {
  const page = findLibraryPage(id);
  if (page) {
    return {
      id,
      title: page.title,
      kind: page.kind === "calculator" ? "calculator" : "page",
    };
  }
  const slug = blogSlugFromPageId(id);
  if (slug) {
    const known = titles?.[id] ?? titles?.[slug];
    return {
      id,
      title: known?.trim() || titleFromBlogSlug(slug),
      kind: "blog",
    };
  }
  return { id, title: id, kind: "page" };
};
