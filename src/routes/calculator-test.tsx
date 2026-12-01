import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ShieldAlert,
  Loader2,
  Calculator as CalculatorIcon,
} from "lucide-react";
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
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <main className="container mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
          <CalculatorIcon className="h-4 w-4 text-primary" />
          <span className="font-medium text-primary">Admin test page</span>
          <span>— calculator featured on a Sharing Plus page</span>
        </div>
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="mb-6">
              <SystemCarousel
                activeIndex={systemIndex}
                onSelect={setSystemIndex}
              />
            </div>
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
            />
          </>
        )}
        <PetProfileDialog sheet={sheet} />
      </main>
    </div>
  );
}
