// Calculator page: loads product + competitor reference data from Cloud via the
// two hooks, then renders the calculator and the pet-profile sheet.

import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { PetProfileDialog } from "@/components/PetProfileDialog";
import { SiteHeader } from "@/components/SiteHeader";
import { Loader2 } from "lucide-react";

const PRODUCT_GROUP = "all_life_stage";
const PRODUCT_NAME = "All Life Stage Dog Food";

export function CalculatorPage() {
  const sheet = useSheetData();
  const competitors = useCompetitorData();

  const availableSizes = sheet.getSizes(PRODUCT_GROUP);
  const supplementContainers = sheet.getSupplementContainers(PRODUCT_GROUP);
  const productPrice = sheet.getProductPrice(PRODUCT_GROUP);

  const loading = sheet.loading || competitors.loading;

  return (
    <div className="min-h-screen bg-background font-sans">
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
          <DogFoodAdvisorCalculator
            productName={PRODUCT_NAME}
            availableSizes={availableSizes}
            supplementContainers={supplementContainers}
            premiumSystemPrice={productPrice ? productPrice.wholesalePrice : 0}
            selectedSize="Small"
            competitorBrands={competitors.data}
            buyNowUrl="#"
          />
        )}
      </main>
      <PetProfileDialog
        availableSizes={availableSizes}
        supplementContainers={supplementContainers}
        premiumKcalCup={458}
        premiumBagWeightLbs={8}
        premiumBagPrice={26.25}
        premiumSystemPrice={productPrice ? productPrice.wholesalePrice : 0}
        productId={1}
      />
    </div>
  );
}
