import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { SystemCarousel } from "@/components/SystemCarousel";
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { useServerFn } from "@tanstack/react-start";
import { getSharedCalculatorPlan } from "@/lib/contact-calculator.functions";
import type { CalculatorPlan } from "@/lib/calculator-plan-schema";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
} from "@/lib/nutritional-systems";

export type BundleCalculatorBlockProps = {
  token: string;
  affiliateId: string | null;
  isActive: boolean;
  onView: () => void;
};

// An interactive calculator block embedded directly in the bundle slide so
// the visitor can use the calculator right inside the bundle without leaving.
export function BundleCalculatorBlock({
  token,
  affiliateId,
  isActive,
  onView,
}: BundleCalculatorBlockProps) {
  const sheet = useSheetData();
  const competitors = useCompetitorData();
  const fetchPlan = useServerFn(getSharedCalculatorPlan);

  const [systemIndex, setSystemIndex] = useState(0);
  const active = NUTRITIONAL_SYSTEMS[systemIndex] || NUTRITIONAL_SYSTEMS[0];

  // The plan on file for the contact this bundle was sent to, so the
  // calculator opens on their pet instead of an empty form. A bundle sent to
  // nobody (or a contact with no plan yet) simply opens blank.
  const [plan, setPlan] = useState<CalculatorPlan | null>(null);
  useEffect(() => {
    let live = true;
    fetchPlan({ data: { token } })
      .then((result) => {
        if (live && result) setPlan(result);
      })
      .catch(() => {
        /* an unknown token just opens a blank calculator */
      });
    return () => {
      live = false;
    };
  }, [token, fetchPlan]);

  useEffect(() => {
    if (isActive) onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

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

  if (loading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[864px]">
      <SystemCarousel
        activeIndex={systemIndex}
        onSelect={setSystemIndex}
        connectedBottom
      />
      <DogFoodAdvisorCalculator
        productImage={active.image}
        productName={active.shortName}
        systemGroup={active.group}
        availableSizes={availableSizes}
        supplementContainers={supplementContainers}
        premiumKcalCup={active.kcalPerCup}
        premiumBagWeightLbs={active.bagWeightLbs}
        premiumBagPrice={active.bagPrice}
        premiumSystemPrice={productPrice ? productPrice.wholesalePrice : 0}
        productId={active.productId}
        selectedSize="Small"
        competitorBrands={competitors.data}
        buyNowUrl="#"
        fieldRepId={affiliateId ?? undefined}
        resolveSystem={resolveSystem}
        sheet={sheet}
        initialPlan={plan}
      />
    </div>
  );
}
