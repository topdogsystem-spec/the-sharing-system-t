// Calculator page: loads product + competitor reference data from Cloud via
// the two hooks, renders the system carousel above the calculator, and swaps
// the calculator's product data (sizes, supplement containers, kcal/cup,
// system price) as the carousel advances through the six nutritional systems.
// The PetProfileDialog supports per-dog food systems so each saved dog can be
// on a different system.

import { useCallback, useEffect, useState } from "react";
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { PetProfileDialog } from "@/components/PetProfileDialog";
import { SystemCarousel } from "@/components/SystemCarousel";
import { CalculatorSystemTabs } from "@/components/calculator/CalculatorSystemTabs";
import { SiteHeader } from "@/components/SiteHeader";
import { Loader2 } from "lucide-react";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
} from "@/lib/nutritional-systems";

export function CalculatorPage() {
  const sheet = useSheetData();
  const competitors = useCompetitorData();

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

  // Lets the comparison price each saved pet on its OWN nutritional system,
  // so editing a pet's food in the slide-out updates the comparison too.
  const { getSizes, getSupplementContainers, getProductPrice } = sheet;
  const resolveSystem = useCallback(
    (group: string) => {
      const price = getProductPrice(group);
      return {
        sizes: getSizes(group),
        supplements: getSupplementContainers(group),
        systemPrice: price ? price.wholesalePrice : 0,
        productId: getSystemByGroup(group)?.productId,
      };
    },
    [getSizes, getSupplementContainers, getProductPrice],
  );

  const loading = sheet.loading || competitors.loading;

  return (
    <div className="min-h-screen bg-calc-bg font-sans">
      <SiteHeader />
      <main className="container mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-6 font-heading text-2xl font-bold">
          Dog Food Advisor Calculator
        </h1>
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="mb-6">
              <SystemCarousel activeIndex={systemIndex} />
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
              resolveSystem={resolveSystem}
              systemTabs={
                <CalculatorSystemTabs
                  activeIndex={systemIndex}
                  onSelect={setSystemIndex}
                />
              }
            />
          </>
        )}
        <PetProfileDialog sheet={sheet} />
      </main>
    </div>
  );
}
