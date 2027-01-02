// A blog article as a slide inside a shared bundle: the article renders inline
// (header image, title, body, Shop Now / Learn More) so the prospect reads it
// without leaving the bundle, and the buttons credit the sharing member.

import { useEffect } from "react";
import { BlogArticle } from "@/components/BlogArticle";
import { buildProductLinkUrl } from "@/lib/productLinks";
import type { BlogPost } from "@/lib/blog-types";

export function BundleBlogBlock({
  post,
  affiliateId,
  isActive,
  onView,
  onBuyClick,
  onLearnMore,
}: {
  post: BlogPost | null;
  affiliateId: string | null;
  isActive: boolean;
  onView: () => void;
  onBuyClick: () => void;
  onLearnMore: () => void;
}) {
  // Count the article as viewed once its slide is reached, the same way a
  // video slide records a view when the visitor scrolls to it.
  useEffect(() => {
    if (isActive) onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  if (!post) {
    return (
      <div className="mx-auto w-full rounded-2xl border border-border/60 bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          This article is no longer available.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full">
      <BlogArticle
        post={post}
        shopUrl={buildProductLinkUrl(post.productUrl, affiliateId)}
        affiliateId={affiliateId}
        onShopClick={onBuyClick}
        onLearnClick={onLearnMore}
      />
    </div>
  );
}
