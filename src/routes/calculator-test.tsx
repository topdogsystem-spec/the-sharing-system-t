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
import { useSheetData } from "@/hooks/useSheetData";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { useIsAdmin } from "@/hooks/useIsAdmin";

const PRODUCT_GROUP = "all_life_stage";
const PRODUCT_NAME = "All Life Stage Dog Food Nutritional System";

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

  const availableSizes = sheet.getSizes(PRODUCT_GROUP);
  const supplementContainers = sheet.getSupplementContainers(PRODUCT_GROUP);
  const productPrice = sheet.getProductPrice(PRODUCT_GROUP);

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
