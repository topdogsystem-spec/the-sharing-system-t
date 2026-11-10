import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Share2,
  ShoppingBag,
  ArrowLeft,
  ExternalLink,
  Info,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { findVideoName } from "@/components/videoCategories";
import { buildBuyNowUrl } from "@/lib/productLinks";

export const Route = createFileRoute("/v/$youtubeId")({
  head: ({ params }) => {
    const name = findVideoName(params.youtubeId);
    const title =
      name === params.youtubeId
        ? "The Sharing System — Video"
        : `${name} — The Sharing System`;
    const description = `Watch "${name}" and learn about Life's Abundance.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: VideoPage,
});

function VideoPage() {
  const { youtubeId } = Route.useParams();
  const navigate = useNavigate();

  const [affiliateId, setAffiliateId] = useState<string | null>(null);
  const [refId, setRefId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const videoName = findVideoName(youtubeId);
  const hasVideo = videoName !== youtubeId;

  // Read the `?ref=` affiliate id from the share link (credit follows the link,
  // not the prospect's login). Also try the signed-in rep's own profile id.
  useEffect(() => {
    let active = true;
    (async () => {
      // ref param from the share link (the rep who shared this video).
      const url = new URL(window.location.href);
      const ref = url.searchParams.get("ref");
      if (ref) setRefId(ref);

      // If the visitor happens to be signed in, prefer their own affiliate id
      // for the Buy Now button (they're a rep viewing their own page).
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (active && user) {
        const { data } = await supabase
          .from("profiles")
          .select("affiliate_id")
          .eq("id", user.id)
          .maybeSingle();
        if (active && data?.affiliate_id) {
          setAffiliateId(data.affiliate_id);
        }
      }
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // The id used to credit the sale: the signed-in rep's own id if present,
  // otherwise the ref from the share link.
  const creditId = affiliateId || refId;
  const buyNowUrl = buildBuyNowUrl(youtubeId, creditId);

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
        {/* Brand header */}
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate({ to: "/" })}
            className="flex items-center gap-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary">
              <Share2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-heading text-lg font-bold tracking-tight">
              The Sharing System
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ to: "/" })}
            className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to library</span>
          </button>
        </div>

        {/* Video player — mobile-first, full width */}
        <div className="relative w-full overflow-hidden rounded-2xl border border-border/50 bg-black shadow-lg">
          <div className="aspect-[9/16] w-full sm:aspect-video">
            <iframe
              className="absolute inset-0 h-full w-full"
              src={`https://www.youtube.com/embed/${youtubeId}?rel=0&autoplay=0&playsinline=1&modestbranding=1`}
              title={videoName}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>

        {/* Title */}
        <h1 className="mt-5 font-heading text-xl font-bold text-primary sm:text-2xl">
          {hasVideo ? videoName : "Video"}
        </h1>

        {/* Buy Now */}
        <div className="mt-4 space-y-3">
          {/* The Buy Now link must carry the rep's `realname` id so the sale is
              credited. That id is resolved client-side from the signed-in
              session (or the ?ref= share param), so the button is disabled
              until that resolves — preventing an uncredited click. */}
          {ready ? (
            <Button
              asChild
              size="lg"
              className="w-full font-semibold text-base"
            >
              <a
                href={buyNowUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Buy ${videoName} on Life's Abundance`}
              >
                <ShoppingBag className="mr-2 h-5 w-5" />
                Buy Now
                <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
              </a>
            </Button>
          ) : (
            <Button
              size="lg"
              disabled
              className="w-full font-semibold text-base"
            >
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading…
            </Button>
          )}

          {!creditId && ready && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                This link is not yet tied to a representative. If you're a rep,
                add your Life's Abundance ID on your{" "}
                <button
                  type="button"
                  onClick={() => navigate({ to: "/profile" })}
                  className="font-medium text-primary hover:underline"
                >
                  My Profile
                </button>{" "}
                page so purchases are credited to you.
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <p className="mt-auto pt-8 text-center text-xs text-muted-foreground">
          The Sharing System — share to inform, not to intrude.
        </p>
      </div>
    </div>
  );
}
