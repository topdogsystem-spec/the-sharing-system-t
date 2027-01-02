import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

import { getBlogPostBySlug } from "@/lib/blog.functions";
import type { BlogPost } from "@/lib/blog-types";
import { resolveShareToken } from "@/lib/share-tokens.functions";
import { buildProductLinkUrl } from "@/lib/productLinks";
import { useShareTracking } from "@/lib/share-tracking";
import { BlogArticle } from "@/components/BlogArticle";
import { PagesEarlyAccessGate } from "@/components/PagesEarlyAccessGate";

type SearchParams = { t?: string };
type LoaderData = { affiliateId: string | null };

const blogOptions = (slug: string) =>
  queryOptions<BlogPost | null>({
    queryKey: ["blog-post", slug],
    queryFn: async () => await getBlogPostBySlug({ data: { slug } }),
  });

// The sharing member's affiliate id, resolved from the opaque share token.
// Kept in the query cache so the loader can prime it during SSR (the Shop Now /
// Learn More links are correct on first paint) and the component reads it back
// with the same key.
const shareAffiliateOptions = (token: string | undefined) =>
  queryOptions<string | null>({
    queryKey: ["blog-share-affiliate", token ?? null],
    queryFn: async () => {
      if (!token) return null;
      try {
        const resolved = await resolveShareToken({ data: { token } });
        return resolved?.affiliateId ?? null;
      } catch {
        // invalid / unknown token — no credit
        return null;
      }
    },
  });

export const Route = createFileRoute("/blog/$slug")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    t: typeof search.t === "string" ? search.t : undefined,
  }),
  head: () => {
    // The article is early-access content, so the loader never carries it —
    // the page keeps a generic title until the reader is let in.
    const title = "Article — The Sharing System";
    const description =
      "Read this article from The Sharing System and learn about Life's Abundance.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  loaderDeps: ({ search }: { search: SearchParams }) => ({ t: search.t }),
  loader: async ({ deps, context }): Promise<LoaderData> => {
    // Only the share-token credit is resolved here. The article itself is
    // fetched by the page once the early-access gate lets the reader in: the
    // server function that returns it requires an admin or contributor
    // session, and SSR has no session to check.
    const affiliateId = await context.queryClient.ensureQueryData(
      shareAffiliateOptions(deps.t),
    );
    return { affiliateId };
  },
  component: BlogPostPage,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <div>
        <h1 className="mb-2 font-heading text-2xl font-bold text-primary">
          Article not found
        </h1>
        <p className="text-muted-foreground">
          This article is unavailable or has not been published yet.
        </p>
      </div>
    </div>
  ),
  errorComponent: () => (
    <div className="flex min-h-screen items-center justify-center p-6 text-center">
      <p className="text-muted-foreground">Could not load this article.</p>
    </div>
  ),
});

function BlogPostPage() {
  const { slug } = Route.useParams();
  const { t: shareToken } = Route.useSearch();

  return (
    <PagesEarlyAccessGate message="Articles are currently available to a small group of contributors. Check back soon!">
      <BlogPostView slug={slug} shareToken={shareToken} />
    </PagesEarlyAccessGate>
  );
}

function BlogPostView({
  slug,
  shareToken,
}: {
  slug: string;
  shareToken: string | undefined;
}) {
  const { data: post } = useSuspenseQuery(blogOptions(slug));
  const { data: affiliateId } = useSuspenseQuery(
    shareAffiliateOptions(shareToken),
  );
  const { trackView, trackBuyClick, trackLearnMore } = useShareTracking();

  // Count the article as viewed when it is opened from a share link.
  useEffect(() => {
    if (shareToken) {
      trackView({ token: shareToken, pageType: "bundle" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareToken]);

  if (!post) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="mb-2 font-heading text-2xl font-bold text-primary">
            Article not found
          </h1>
          <p className="text-muted-foreground">
            This article is unavailable or has not been published yet.
          </p>
        </div>
      </div>
    );
  }

  const shopUrl = buildProductLinkUrl(post.productUrl, affiliateId);

  return (
    <div className="relative min-h-screen overflow-hidden bg-background font-sans">
      {/* Ambient brand backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, color-mix(in oklab, var(--primary) 18%, transparent), transparent 70%)",
        }}
      />

      <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-6 sm:py-10">
        <BlogArticle
          post={post}
          shopUrl={shopUrl}
          affiliateId={affiliateId}
          onShopClick={() => {
            if (shareToken) {
              trackBuyClick({ token: shareToken, pageType: "bundle" });
            }
          }}
          onLearnClick={() => {
            if (shareToken) {
              trackLearnMore({ token: shareToken, pageType: "bundle" });
            }
          }}
        />

        <p className="mt-8 text-center text-xs text-muted-foreground">
          The Sharing System — a Healthy Endeavors company
        </p>
      </div>
    </div>
  );
}
