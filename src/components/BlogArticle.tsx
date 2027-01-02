// The article itself — header image, title, rich body, and the two
// Life's Abundance buttons. Shared by the public /blog/<slug> page and the
// blog slide inside a shared bundle so both read identically.

import { BookOpen, ExternalLink, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichTextContent } from "@/components/RichTextEditor";
import { creditLifesAbundanceLinks } from "@/lib/productLinks";
import type { BlogPost } from "@/lib/blog-types";

export function BlogArticle({
  post,
  shopUrl,
  affiliateId,
  onShopClick,
  onLearnClick,
}: {
  post: BlogPost;
  /** Credit-bearing Life's Abundance link (rep id already attached). */
  shopUrl: string;
  /**
   * The sharing member's rep id. Links written into the article body point at
   * Life's Abundance too, so they get the same credit as the two buttons.
   */
  affiliateId?: string | null;
  onShopClick?: () => void;
  onLearnClick?: () => void;
}) {
  const bodyHtml = creditLifesAbundanceLinks(post.body, affiliateId);

  return (
    <article className="w-full">
      {post.headerImageUrl && (
        <img
          src={post.headerImageUrl}
          alt={post.title}
          className="mb-5 aspect-[16/9] w-full rounded-2xl object-cover shadow-lg"
          loading="eager"
        />
      )}

      <h1 className="mb-2 font-heading text-2xl font-bold leading-tight text-primary sm:text-3xl">
        {post.title}
      </h1>
      {post.excerpt && (
        <p className="mb-5 text-base text-muted-foreground">{post.excerpt}</p>
      )}

      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-6">
        <RichTextContent html={bodyHtml} />
      </div>

      <div className="mt-5 flex flex-row items-stretch gap-3">
        {/* Learn More — same destination as Shop Now. Left on every screen. */}
        <Button
          asChild
          size="lg"
          variant="outline"
          className="h-14 min-w-0 flex-1 border-primary/60 bg-primary/10 px-3 text-sm font-semibold text-primary hover:bg-primary/20 sm:px-4 sm:text-base"
        >
          <a
            href={shopUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Learn more about ${post.title} on Life's Abundance`}
            onClick={onLearnClick}
          >
            <BookOpen className="mr-2 h-5 w-5 shrink-0" />
            Learn More
            <ExternalLink className="ml-2 hidden h-4 w-4 opacity-80 sm:inline" />
          </a>
        </Button>
        <Button
          asChild
          size="lg"
          className="h-14 min-w-0 flex-1 px-3 text-sm font-semibold sm:px-4 sm:text-base"
        >
          <a
            href={shopUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Shop on Life's Abundance`}
            onClick={onShopClick}
          >
            <ShoppingBag className="mr-2 h-5 w-5 shrink-0" />
            Shop Now
            <ExternalLink className="ml-2 hidden h-4 w-4 opacity-80 sm:inline" />
          </a>
        </Button>
      </div>
    </article>
  );
}
