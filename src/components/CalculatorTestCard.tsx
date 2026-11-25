// Special card rendered in the admin-only "Testing" category for the
// calculator test placement. It is NOT a YouTube video — it links to the
// admin-only /calculator-test Sharing Plus page that features the Dog Food
// Advisor Calculator with the All Life Stage Dog Food sizes selectable.
// Styled to match the standard VideoCard footer so it reads as a carousel
// card, with a calculator glyph instead of a video thumbnail.

import { Link } from "@tanstack/react-router";
import { Calculator as CalculatorIcon, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CalculatorTestCard({
  name,
  num,
}: {
  name?: string;
  num?: number;
}) {
  return (
    <div className="flex h-full flex-col justify-center p-1">
      <div className="group flex w-full flex-col overflow-hidden rounded-2xl border border-border/50 bg-card shadow-lg transition-all hover:border-primary/30 hover:shadow-xl">
        {/* Thumbnail stand-in — calculator glyph on a primary-tinted field */}
        <div
          data-video-thumb
          className="relative flex aspect-[9/16] w-full items-center justify-center overflow-hidden bg-primary/10"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <CalculatorIcon className="h-8 w-8" />
          </div>
        </div>
        {/* Action footer — mirrors the standard VideoCard footer */}
        <div className="flex flex-col gap-1 border-t border-border/40 p-3">
          <div className="flex flex-col">
            {num != null && (
              <span className="text-center text-[11px] font-medium tabular-nums text-primary">
                #{num}
              </span>
            )}
            <h3 className="text-center font-heading text-sm font-semibold leading-tight text-primary line-clamp-2">
              {name || "Calculator Test"}
            </h3>
          </div>
          <p className="mt-0.5 text-center text-[11px] leading-tight text-muted-foreground/80 line-clamp-1">
            All Life Stage Dog Food sizes
          </p>
          <Button
            asChild
            size="sm"
            className="mt-1.5 w-full rounded-full text-xs"
          >
            <Link to="/calculator-test">
              <CalculatorIcon className="mr-2 h-3 w-3" />
              Open Calculator
              <ArrowRight className="ml-2 h-3 w-3" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
