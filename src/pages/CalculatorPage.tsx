// Calculator page: loads product + competitor reference data from Cloud via
// the two hooks, renders the system carousel above the calculator, and swaps
// the calculator's product data (sizes, supplement containers, kcal/cup,
// system price) as the carousel advances through the six nutritional systems.
// Each saved pet keeps its own food system, resolved through `resolveSystem`,
// and the saved-pets list opens inline under the calculator.

import { useCallback, useEffect, useState } from "react";
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { useRestoreCodeAccess } from "@/hooks/useRestoreCodeAccess";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { PagesEarlyAccessGate } from "@/components/PagesEarlyAccessGate";
import { SystemCarousel } from "@/components/SystemCarousel";
import { SiteHeader } from "@/components/SiteHeader";
import { Loader2 } from "lucide-react";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
} from "@/lib/nutritional-systems";

export function CalculatorPage() {
  const sheet = useSheetData();
  const competitors = useCompetitorData();
  // A printed feeding plan's QR code opens /calculator?plan=<code>. That code
  // is the credential, so it lets the prospect in without the early-access
  // role; a plain visit to /calculator stays restricted.
  const restoreAccess = useRestoreCodeAccess();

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

  if (restoreAccess === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <PagesEarlyAccessGate
      message="The calculator is currently available to a small group of contributors. Check back soon!"
      allow={restoreAccess === "valid"}
    >
      <div className="min-h-screen bg-calc-bg font-sans">
        <SiteHeader />
        <main className="container mx-auto max-w-4xl px-4 py-8">
          <h1 className="mb-6 font-heading text-2xl font-bold">
            Dog Food Calculator
          </h1>
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <>
              <SystemCarousel activeIndex={systemIndex} connected />
              <DogFoodAdvisorCalculator
                productName={active.name}
                activeSystemIndex={systemIndex}
                onSelectSystem={setSystemIndex}
                connectedTop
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
                competitorBrands={competitors.data}
                buyNowUrl="#"
                resolveSystem={resolveSystem}
                sheet={sheet}
              />
            </>
          )}
        </main>
      </div>
    </PagesEarlyAccessGate>
  );
}
