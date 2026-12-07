import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ShieldAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/SiteHeader";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { PetProfileDialog } from "@/components/PetProfileDialog";
import { SystemCarousel } from "@/components/SystemCarousel";
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { NUTRITIONAL_SYSTEMS } from "@/lib/nutritional-systems";

export const Route = createFileRoute("/calculator-test")({
  head: () => ({
    meta: [
      { title: "Calculator Test — The Sharing System" },
      {
        name: "description",
        content:
          "Admin-only preview of the Dog Food Advisor Calculator on a Sharing Plus page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CalculatorTestPage,
});

function CalculatorTestPage() {
  const sheet = useSheetData();
  const competitors = useCompetitorData();
  const { isAdmin, loaded } = useIsAdmin();

  const [systemIndex, setSystemIndex] = useState(0);
  const active = NUTRITIONAL_SYSTEMS[systemIndex];

  // When a shared calculator URL carries a system group, the calculator
  // dispatches this event so the carousel + data swap to that system.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      const group = (e as CustomEvent).detail as string | null;
      if (!group) return;
      const idx = NUTRITIONAL_SYSTEMS.findIndex((s) => s.group === group);
      if (idx >= 0) setSystemIndex(idx);
    };
    window.addEventListener("calculator-set-system", handler);
    return () => window.removeEventListener("calculator-set-system", handler);
  }, []);

  const availableSizes = sheet.getSizes(active.group);
  const supplementContainers = sheet.getSupplementContainers(active.group);
  const productPrice = sheet.getProductPrice(active.group);

  const loading = sheet.loading || competitors.loading || !loaded;

  // Gate the page to admins only. The Testing category is admin-only, so the
  // share page it links to should be too. Non-admins (or signed-out visitors)
  // see a restricted notice instead of the calculator.
  if (loaded && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <ShieldAlert className="h-12 w-12 text-destructive" />
        <h1 className="font-heading text-2xl font-bold">Access restricted</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          This is an admin-only test page for previewing the calculator on a
          Sharing Plus page.
        </p>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to video library
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-calc-bg font-sans">
      <SiteHeader />
      <main className="container mx-auto max-w-4xl px-4 pt-24 pb-8">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            {/* Desktop: carousel and calculator side by side; the expanded
                compare section renders full width in the slot below both. */}
            <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-stretch lg:gap-8">
              <div className="lg:w-1/2 lg:shrink-0">
                <SystemCarousel
                  activeIndex={systemIndex}
                  onSelect={setSystemIndex}
                />
              </div>
              <div className="lg:min-w-0 lg:flex-1">
                <DogFoodAdvisorCalculator
                  productName={active.name}
                  systemGroup={active.group}
                  availableSizes={availableSizes}
                  supplementContainers={supplementContainers}
                  premiumKcalCup={active.kcalCup}
                  premiumBagWeightLbs={active.bagWeightLbs}
                  premiumBagPrice={active.bagPrice}
                  premiumSystemPrice={
                    productPrice ? productPrice.wholesalePrice : 0
                  }
                  productId={active.productId}
                  selectedSize="Small"
                  competitorBrands={competitors.data}
                  buyNowUrl="#"
                  comparePortalId="calc-compare-slot"
                />
              </div>
            </div>
            <div id="calc-compare-slot" />
          </>
        )}
        <PetProfileDialog sheet={sheet} />
      </main>
    </div>
  );
}
