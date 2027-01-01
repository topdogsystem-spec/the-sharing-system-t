// A page block: a shareable page from the Pages library that rides in the same
// bundle as the videos. The calculator renders inline (BundleCalculatorBlock)
// and blog articles render inline (BundleBlogBlock); this is the fallback for
// any other page: its subject glyph, title, tagline and an open button that
// carries the bundle token so the visit stays attributed to the sharing rep.

import { useEffect } from "react";
import { Calculator, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findLibraryPage } from "@/lib/library-pages";

export function BundlePageBlock({
  pageId,
  token,
  isActive,
  onView,
}: {
  pageId: string;
  token: string;
  isActive: boolean;
  onView: () => void;
}) {
  const page = findLibraryPage(pageId);

  // Count the page as viewed once its slide is reached, the same way a video
  // slide records a view when the visitor scrolls to it.
  useEffect(() => {
    if (isActive) onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  if (!page) return null;
  const href = `${page.href}?t=${encodeURIComponent(token)}`;

  return (
    <div className="mx-auto w-full">
      <div className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-2xl bg-primary/10 shadow-lg">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Calculator className="h-8 w-8" />
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        <h2 className="text-center font-heading text-xl font-bold text-primary">
          {page.title}
        </h2>
        <p className="text-center text-sm text-muted-foreground">
          {page.tagline}
        </p>
        <Button
          asChild
          size="lg"
          className="h-14 w-full text-base font-semibold"
        >
          <a href={href} onClick={onView}>
            {page.openLabel}
            <ExternalLink className="ml-2 h-4 w-4 opacity-80" />
          </a>
        </Button>
      </div>
    </div>
  );
}
