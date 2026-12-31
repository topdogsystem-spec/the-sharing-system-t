import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { SystemCarousel } from "@/components/SystemCarousel";
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { CompareScopeProvider } from "@/hooks/useCompareSession";
import { FeedingListScopeProvider } from "@/hooks/useFeedingList";
import { PlanCodeScopeProvider } from "@/hooks/usePlanCode";
import { useServerFn } from "@tanstack/react-start";
import {
  getSharedCalculatorPlan,
  markSharedPlanPrinted,
} from "@/lib/contact-calculator.functions";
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
  const markPrinted = useServerFn(markSharedPlanPrinted);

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

  // Every store the calculator keeps on the device is scoped to this share
  // link: the saved pets, the "Compare to Your Brand" values, and the restore
  // code. Without the scopes the shared calculator opened on whatever the
  // viewer's own browser was holding — a member previewing their own link saw
  // their own saved pets (and their own code) instead of the prospect's plan.
  // Scoping also means a prospect's pets stay with the link they were entered
  // on, and never overwrite the member's own list or code.
  return (
    <CompareScopeProvider storageKey={`share-compare-${token}`}>
      <FeedingListScopeProvider storageKey={`share-calc-${token}`}>
        <PlanCodeScopeProvider
          storageKey={`share-plan-${token}`}
          listEventName={`share-calc-${token}:changed`}
        >
          <div className="mx-auto w-full max-w-[864px]">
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
              fieldRepId={affiliateId ?? undefined}
              resolveSystem={resolveSystem}
              sheet={sheet}
              initialPlan={plan}
              // The prospect printed the plan: stamp the contact this link was
              // sent to, so the member's Print Plan tile reads Yes.
              onPrintPlan={() => {
                markPrinted({ data: { token } }).catch(() => {});
              }}
            />
          </div>
        </PlanCodeScopeProvider>
      </FeedingListScopeProvider>
    </CompareScopeProvider>
  );
}
