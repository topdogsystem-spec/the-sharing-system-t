// The Calc Stats tab of a contact's engagement panel.
//
// The real calculator is embedded here — the same component the shared bundle
// renders, without the system carousel above it — so what the member sees is an
// exact replica of what the prospect will see.
//
// Two ways a plan lands on a prospect, both shown here:
//   - the member fills in the pet (and the current-brand comparison) on the
//     prospect's behalf, then shares the calculator so the prospect can price
//     it themselves;
//   - the prospect saves their own pet inside that shared calculator, which
//     writes the plan back to this contact.
//
// The calculator's saved pets live in a list scoped to this contact, so the
// prospect's pets never mix with the member's own saved pets, and saving a pet
// writes the plan to the contact instead of minting a member restore code.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Calculator, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { DogFoodAdvisorCalculator } from "@/components/DogFoodAdvisorCalculator";
import { ShareDialog } from "@/components/ShareDialog";
import { Button } from "@/components/ui/button";
import { useAffiliateId } from "@/hooks/useAffiliateId";
import { useCompetitorData } from "@/hooks/useCompetitorData";
import { CompareScopeProvider } from "@/hooks/useCompareSession";
import { FeedingListScopeProvider } from "@/hooks/useFeedingList";
import { useSheetData } from "@/hooks/useSheetData";
import type { CalculatorPlan } from "@/lib/calculator-plan-schema";
import {
  markContactPlanPrinted,
  saveContactCalculatorPlan,
} from "@/lib/contact-calculator.functions";
import { CALCULATOR_PAGE_ID, samePlanContent } from "@/lib/contact-calculator";
import { contactFullName, type ContactWithStats } from "@/lib/contact-types";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
} from "@/lib/nutritional-systems";
import { mintShareBundle } from "@/lib/share-bundles.functions";
import { deleteShareToken } from "@/lib/share-tokens.functions";

/** The index of a food system in the calculator's registry. */
function indexForGroup(group: string | null | undefined): number {
  if (!group) return 0;
  const index = NUTRITIONAL_SYSTEMS.findIndex((s) => s.group === group);
  return index >= 0 ? index : 0;
}

export function ContactCalcPanel({
  contact,
  onChanged,
}: {
  contact: ContactWithStats;
  onChanged: () => void;
}) {
  const sheet = useSheetData();
  const competitors = useCompetitorData();
  const { affiliateId } = useAffiliateId();
  const savePlanFn = useServerFn(saveContactCalculatorPlan);
  const markPrintedFn = useServerFn(markContactPlanPrinted);
  const mintBundle = useServerFn(mintShareBundle);
  const deleteToken = useServerFn(deleteShareToken);
  const navigate = useNavigate();

  const record = contact.calculator ?? null;
  const plan = record?.plan ?? null;

  const [systemIndex, setSystemIndex] = useState(() =>
    indexForGroup(plan?.pets[0]?.systemGroup),
  );
  const [sharing, setSharing] = useState(false);
  // The minted calculator link, handed to the same Text / Email / Copy dialog
  // the Sharing Plus library uses. Null while the dialog is closed. The token
  // is kept so "make this part of a larger bundle" can discard the one-page
  // link it replaces.
  const [shareDialog, setShareDialog] = useState<{
    url: string;
    token: string;
  } | null>(null);

  // A plan on file (or a restored one) picks its own food system.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      const group = (e as CustomEvent).detail as string | null;
      if (!group) return;
      setSystemIndex(indexForGroup(group));
    };
    window.addEventListener("calculator-set-system", handler);
    return () => window.removeEventListener("calculator-set-system", handler);
  }, []);

  const active = NUTRITIONAL_SYSTEMS[systemIndex] ?? NUTRITIONAL_SYSTEMS[0];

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

  // Saving a pet in the embedded calculator writes the plan to this contact —
  // no restore code is minted on the member's own account.
  const persistPlan = useCallback(
    async (next: CalculatorPlan) => {
      // Nothing changed — skip the write, so re-opening a contact never bumps
      // the plan's timestamp or flips "Saved by the prospect" to "Entered by
      // you".
      const stored = contact.calculator?.plan;
      if (stored && samePlanContent(stored, next)) return true;
      try {
        const result = await savePlanFn({
          data: { contactId: contact.id, plan: next },
        });
        if (!result.ok) {
          toast.error("Could not save the calculator plan.");
          return false;
        }
        onChanged();
        return true;
      } catch {
        toast.error("Could not save the calculator plan.");
        return false;
      }
    },
    [contact.id, contact.calculator?.plan, savePlanFn, onChanged],
  );

  // Printing the plan from this calculator stamps the contact, so the Print
  // Plan tile above reads Yes. Fire-and-forget: a failed stamp never blocks the
  // print sheet the member just opened.
  const markPrinted = useCallback(() => {
    markPrintedFn({ data: { contactId: contact.id } })
      .then(() => onChanged())
      .catch(() => {});
  }, [contact.id, markPrintedFn, onChanged]);

  // Shares the calculator on its own, attributed to this contact, so anything
  // the prospect saves inside it comes straight back here. The link opens in
  // the same Text / Email / Copy dialog the Sharing Plus library uses, so the
  // member picks how to send it (and the Text option follows the device, as it
  // does there).
  const share = async () => {
    setSharing(true);
    try {
      const token = await mintBundle({
        data: {
          videoIds: [],
          pageIds: [CALCULATOR_PAGE_ID],
          contactId: contact.id,
        },
      });
      setShareDialog({ url: `${window.location.origin}/b/${token}`, token });
      onChanged();
    } catch {
      toast.error("Could not create the calculator link.");
    } finally {
      setSharing(false);
    }
  };

  // "Yes, add to a bundle" on the share dialog's first screen: the one-page
  // calculator link was never sent, so discard it (otherwise it lingers in
  // Videos Sent as a phantom row) and open the library in build mode with the
  // calculator already in the bundle, attributed to this contact.
  const addToBundle = () => {
    const token = shareDialog?.token;
    setShareDialog(null);
    if (token) {
      deleteToken({ data: { token, pageType: "bundle" } }).catch(() => {});
    }
    navigate({
      to: "/",
      search: { contact: contact.id, bundle: CALCULATOR_PAGE_ID },
    });
  };

  const loading = sheet.loading || competitors.loading;

  return (
    <div className="space-y-3">
      {!record && (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          No calculator plan yet. Enter {contact.firstName}'s pet below and
          share the calculator so they can price it themselves.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void share()} disabled={sharing}>
          {sharing ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-1.5 h-4 w-4" />
          )}
          Share calculator
        </Button>
      </div>

      {/* Both stores are scoped to this contact: the pets it saves and the
          current brand typed into "Compare to Your Brand" belong to this
          prospect alone, never to another contact or to the member's own
          calculator. */}
      <CompareScopeProvider storageKey={`contact-compare-${contact.id}`}>
        <FeedingListScopeProvider storageKey={`contact-calc-${contact.id}`}>
          <div className="mx-auto w-full max-w-[864px]">
            {loading ? (
              <div className="flex min-h-[360px] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <DogFoodAdvisorCalculator
                productName={active.name}
                activeSystemIndex={systemIndex}
                onSelectSystem={setSystemIndex}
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
                persistPlan={persistPlan}
                onPrintPlan={markPrinted}
              />
            )}
          </div>
        </FeedingListScopeProvider>
      </CompareScopeProvider>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
        Anything you enter here — or the prospect saves in the shared calculator
        — is kept with this contact.
      </p>

      {/* The same Text / Email / Copy dialog the Sharing Plus library opens,
          so the member chooses how to send the calculator link — with a first
          screen offering to fold the calculator into a larger bundle. */}
      <ShareDialog
        open={shareDialog !== null}
        onOpenChange={(open) => {
          if (!open) setShareDialog(null);
        }}
        url={shareDialog?.url ?? ""}
        title="Share this calculator"
        description={`Choose how you'd like to send ${contactFullName(contact)}'s calculator link.`}
        bundlePrompt={{
          question: "Add this calculator to a bundle?",
          description: `Send ${contactFullName(contact)} the calculator on its own, or mix it with videos and pages in one shareable link.`,
          yesLabel: "Yes, choose more",
          noLabel: "No, just share",
          onAddToBundle: addToBundle,
        }}
      />
    </div>
  );
}
