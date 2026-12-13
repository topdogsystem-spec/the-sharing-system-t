// Inline compare section + 3-card comparison + benefits + share dialog.
// Matches the visual design spec and screenshot exactly.

import { useState } from "react";
import { toast } from "sonner";
import {
  Info,
  CheckCircle2,
  Share2,
  Link2,
  Mail,
  MessageSquare,
  Printer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export type CompareState = {
  compareBrand: string;
  compareOwner: string;
  compareCalories: string;
  comparePrice: string;
  compareBagWeight: string;
};

export type CompareHandlers = {
  setCompareBrand: (v: string) => void;
  setCompareOwner: (v: string) => void;
  setCompareCalories: (v: string) => void;
  setComparePrice: (v: string) => void;
  setCompareBagWeight: (v: string) => void;
};

export type CompetitorResult = {
  dailyCost: number | null;
  monthlyCost: number | null;
  savingsDaily: number | null;
  savingsMonthly: number | null;
};

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

// Signed price difference between the member's current brand and our cost.
// A minus sign means our cost is less than their brand; a plus sign means it
// is more.
const fmtDiff = (diff: number | null) => {
  if (diff === null || Math.abs(diff) < 0.005) return "$0.00";
  return diff > 0 ? `-$${fmt(diff)}` : `+$${fmt(Math.abs(diff))}`;
};

// Feature switch for the bottom of the comparison area: the "Life's Abundance
// offers these benefits" card, its bullet list, and the Share Calculator
// Results button. Nothing was deleted — flip this to `true` to show the
// section again.
const SHOW_COMPARE_BENEFITS = false;

export function CalculatorCompareSection({
  state,
  handlers,
  competitorBrands,
  hasWeight,
  competitor,
  ourDailyCost,
  ourFoodDailyCost,
  accentColor,
  shareUrl,
  buyNowUrl,
  fieldRepId,
  onPrint,
  savedPets,
  selectedPetIds,
  onTogglePet,
  needsManualEntry,
  noPetSelected,
  petCount,
}: {
  state: CompareState;
  handlers: CompareHandlers;
  competitorBrands: {
    brand: string;
    caloriesPerCup: string;
    bagWeightLbs: string;
    pricePerBag: string;
    owner?: string | null;
  }[];
  hasWeight: boolean;
  competitor: CompetitorResult;
  ourDailyCost: number;
  ourFoodDailyCost: number;
  accentColor: string;
  shareUrl: string;
  buyNowUrl: string;
  fieldRepId: string;
  onPrint: () => void;
  /** Saved pets that can be included in the brand comparison. */
  savedPets: { id: string; name: string }[];
  /** Ids of the saved pets currently selected for the comparison. */
  selectedPetIds: string[];
  onTogglePet: (id: string) => void;
  /** No saved pets and no activity level / weight entered yet. */
  needsManualEntry: boolean;
  /** Saved pets exist but none are selected. */
  noPetSelected: boolean;
  /** How many pets the comparison totals cover. */
  petCount: number;
}) {
  const [showShare, setShowShare] = useState(false);
  // The comparison figures only make sense once there is something to
  // compare: at least one selected pet, or a complete manual entry.
  const showValues =
    !needsManualEntry && !noPetSelected && (savedPets.length > 0 || hasWeight);

  function copyShareLink() {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl).then(
      () => toast.success("Calculator link copied to clipboard."),
      () => toast.error("Could not copy link."),
    );
  }

  function shareEmail() {
    const subject = "Dog Food Calculator";
    const body = `Check out this dog food calculator result:\n${shareUrl}`;
    window.location.href = `mailto:?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;
  }

  function shareText() {
    const body = `Dog Food Calculator: ${shareUrl}`;
    window.location.href = `sms:?&body=${encodeURIComponent(body)}`;
  }

  return (
    <div className="mt-6 w-full animate-in fade-in slide-in-from-top-4 duration-300 space-y-6 text-left">
      {/* 4 Inputs Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Your Brand */}
        <div className="space-y-1.5">
          <Label
            htmlFor="brand"
            className="text-[10px] font-bold uppercase tracking-wider text-white/70"
          >
            Your Brand of Food
          </Label>
          <Input
            id="brand"
            list="competitor-brands-list"
            value={state.compareBrand}
            onChange={(e) => handlers.setCompareBrand(e.target.value)}
            placeholder="e.g. Purina Pro Plan"
            className="h-11 rounded-xl border-white/15 bg-black/25 text-white placeholder:text-white/40 font-medium px-3.5 focus-visible:ring-1 focus-visible:ring-white/30"
          />
          <datalist id="competitor-brands-list">
            {competitorBrands.map((b) => (
              <option key={b.brand} value={b.brand} />
            ))}
          </datalist>
        </div>

        {/* Price per Bag */}
        <div className="space-y-1.5">
          <Label
            htmlFor="price"
            className="text-[10px] font-bold uppercase tracking-wider text-white/70"
          >
            Price per Bag ($)
          </Label>
          <Input
            id="price"
            type="number"
            max={999}
            value={state.comparePrice}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") {
                handlers.setComparePrice("");
                return;
              }
              if (!/^\d*\.?\d*$/.test(v)) return;
              const n = parseFloat(v);
              if (!isNaN(n) && n > 999) return;
              handlers.setComparePrice(v);
            }}
            placeholder="e.g. 59.99"
            className="h-11 rounded-xl border-white/15 bg-black/25 text-white placeholder:text-white/40 font-medium px-3.5 focus-visible:ring-1 focus-visible:ring-white/30"
          />
        </div>

        {/* Calories (Kcal/cup) */}
        <div className="space-y-1.5">
          <Label
            htmlFor="kcal"
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white/70"
          >
            <span>Calories (Kcal/cup)</span>
            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="text-white/70 hover:text-white transition-colors"
                  aria-label="Where to find calories"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </DialogTrigger>
              <DialogContent className="z-[100] flex w-[90vw] max-w-[400px] flex-col items-center border-white/15 bg-[#25461c] text-white p-6 shadow-2xl">
                <DialogHeader>
                  <DialogTitle className="text-white font-heading text-lg">
                    Where to find calories per cup
                  </DialogTitle>
                </DialogHeader>
                <p className="text-sm text-white/80 text-center mt-2">
                  Look on the back or side panel of your pet&rsquo;s bag of food
                  under &ldquo;Calorie Content (Calculated)&rdquo; for kcal/cup.
                </p>
              </DialogContent>
            </Dialog>
          </Label>
          <Input
            id="kcal"
            type="number"
            max={999}
            value={state.compareCalories}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") {
                handlers.setCompareCalories("");
                return;
              }
              if (!/^\d*\.?\d*$/.test(v)) return;
              const n = parseFloat(v);
              if (!isNaN(n) && n > 999) return;
              handlers.setCompareCalories(v);
            }}
            placeholder="e.g. 350"
            className="h-11 rounded-xl border-white/15 bg-black/25 text-white placeholder:text-white/40 font-medium px-3.5 focus-visible:ring-1 focus-visible:ring-white/30"
          />
        </div>

        {/* Bag Weight */}
        <div className="space-y-1.5">
          <Label
            htmlFor="baglbs"
            className="text-[10px] font-bold uppercase tracking-wider text-white/70"
          >
            Bag Weight (lbs)
          </Label>
          <Input
            id="baglbs"
            type="number"
            max={200}
            value={state.compareBagWeight}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") {
                handlers.setCompareBagWeight("");
                return;
              }
              if (!/^\d*\.?\d*$/.test(v)) return;
              const n = parseFloat(v);
              if (!isNaN(n) && n > 200) return;
              handlers.setCompareBagWeight(v);
            }}
            placeholder="e.g. 30"
            className="h-11 rounded-xl border-white/15 bg-black/25 text-white placeholder:text-white/40 font-medium px-3.5 focus-visible:ring-1 focus-visible:ring-white/30"
          />
        </div>
      </div>

      {/* Saved pets selector — the comparison covers every selected pet. */}
      {savedPets.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
            Choose which pets to compare
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {savedPets.map((pet) => (
              <label
                key={pet.id}
                htmlFor={`compare-pet-${pet.id}`}
                className="flex cursor-pointer items-center gap-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                <Checkbox
                  id={`compare-pet-${pet.id}`}
                  checked={selectedPetIds.includes(pet.id)}
                  onCheckedChange={() => onTogglePet(pet.id)}
                  className="border-white/60 data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c] data-[state=checked]:text-white"
                />
                <span>{pet.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Prompts when there is nothing to compare yet */}
      {needsManualEntry && (
        <div className="rounded-2xl border border-white/15 bg-black/25 px-4 py-3 text-center">
          <p className="text-sm font-semibold text-white">
            Enter your pet&rsquo;s activity level and weight above to compare
            the cost of your current brand.
          </p>
        </div>
      )}
      {noPetSelected && (
        <div className="rounded-2xl border border-white/15 bg-black/25 px-4 py-3 text-center">
          <p className="text-sm font-semibold text-white">
            Select at least one pet above to see the comparison.
          </p>
        </div>
      )}

      {/* Comparison Values (Your Brand, Daily Food, Food + Supplement) with the
          price difference shown beside each of our two daily figures — the same
          stacked treatment the monthly cost gets in the calculator above. */}
      {showValues && (
        <>
          <div className="flex flex-row flex-wrap items-start justify-center gap-8 pt-2">
            {/* Your Brand Daily Cost */}
            <div className="flex flex-col items-center justify-center text-center">
              <p className="font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight text-white">
                {competitor.dailyCost !== null
                  ? `$${fmt(competitor.dailyCost)}`
                  : "$0.00"}
              </p>
              <p className="mt-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
                Your Brand Daily Cost
              </p>
            </div>

            {/* Daily Food Cost + price difference */}
            <div className="flex flex-col items-center text-center">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <p className="font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight text-white">
                  ${fmt(ourFoodDailyCost)}
                </p>
                <div className="flex flex-col items-start text-left leading-tight">
                  <span
                    className="font-heading text-xs sm:text-sm font-bold tabular-nums"
                    style={{ color: accentColor }}
                  >
                    {fmtDiff(
                      competitor.dailyCost !== null
                        ? competitor.dailyCost - ourFoodDailyCost
                        : null,
                    )}
                  </span>
                  <span
                    className="text-[10px] sm:text-xs font-semibold"
                    style={{ color: accentColor }}
                  >
                    vs. your brand
                  </span>
                </div>
              </div>
              <p className="mt-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
                Daily Food Cost
              </p>
            </div>

            {/* Daily Food + Supplement + price difference */}
            <div className="flex flex-col items-center text-center">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <p className="font-heading text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight text-white">
                  ${fmt(ourDailyCost)}
                </p>
                <div className="flex flex-col items-start text-left leading-tight">
                  <span
                    className="font-heading text-xs sm:text-sm font-bold tabular-nums"
                    style={{ color: accentColor }}
                  >
                    {fmtDiff(competitor.savingsDaily)}
                  </span>
                  <span
                    className="text-[10px] sm:text-xs font-semibold"
                    style={{ color: accentColor }}
                  >
                    vs. your brand
                  </span>
                </div>
              </div>
              <p className="mt-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/60">
                Daily Food + Supplement
              </p>
            </div>
          </div>
          {petCount > 1 && (
            <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-wider text-white/50">
              Combined total for {petCount} pets
            </p>
          )}
        </>
      )}

      {/* Benefits Card & Share Button — temporarily hidden behind
          SHOW_COMPARE_BENEFITS (see top of file). */}
      {SHOW_COMPARE_BENEFITS && competitor.dailyCost !== null && (
        <div className="rounded-3xl border border-white/10 bg-black/25 p-6 sm:p-8">
          <p className="mb-6 text-center text-base sm:text-lg font-bold text-white font-heading">
            {competitor.savingsDaily !== null && competitor.savingsDaily < 0 ? (
              <>
                For only{" "}
                <span style={{ color: "#e86c1c" }}>
                  ${fmt(Math.abs(competitor.savingsDaily))}
                </span>{" "}
                more, Life&rsquo;s Abundance offers these benefits:
              </>
            ) : competitor.savingsDaily !== null &&
              competitor.savingsDaily > 0 ? (
              <>
                Life&rsquo;s Abundance costs{" "}
                <span style={{ color: "#e86c1c" }}>
                  ${fmt(competitor.savingsDaily)}
                </span>{" "}
                less and offers these benefits:
              </>
            ) : (
              "Life's Abundance offers these benefits:"
            )}
          </p>

          <ul className="mx-auto w-fit space-y-3.5 text-left text-sm sm:text-base text-white/90">
            {[
              "A matching Companion Supplement with 28+ additional nutrients and enzymes.",
              "A synergistic selection of treats with no conflicting ingredients.",
              "A matching line of pet care products including dental, skin and coat, ear care, and more.",
              "A single trusted source with No Recalls - Ever",
              `Life's Abundance is employee owned, ${state.compareBrand || "Blue Wilderness"} is owned by ${state.compareOwner || "General Mills"}`,
            ].map((b) => (
              <li key={b} className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4ca626]" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex justify-center">
            <Dialog open={showShare} onOpenChange={setShowShare}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-white/20 transition-all active:scale-95"
                >
                  <Share2 className="h-4 w-4" /> Share Calculator Results
                </button>
              </DialogTrigger>
              <DialogContent className="border border-white/15 bg-[#25461c] text-white shadow-2xl sm:max-w-md">
                <DialogHeader>
                  <div className="flex items-center gap-2">
                    <Share2 className="h-6 w-6" style={{ color: "#e86c1c" }} />
                    <DialogTitle className="text-2xl font-bold text-white font-heading">
                      Share Results
                    </DialogTitle>
                  </div>
                  <p className="text-sm text-white/70">
                    Share this calculator result with a friend.
                  </p>
                </DialogHeader>
                <div className="flex flex-col gap-3 py-4">
                  <Button
                    onClick={copyShareLink}
                    className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-[#e86c1c] hover:bg-[#e86c1c] hover:text-white"
                  >
                    <Link2 className="mr-2 h-4 w-4 text-[#e86c1c]" /> Copy Link
                  </Button>
                  <Button
                    onClick={shareEmail}
                    variant="outline"
                    className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-[#e86c1c] hover:bg-[#e86c1c] hover:text-white"
                  >
                    <Mail className="mr-2 h-4 w-4 text-[#e86c1c]" /> Share via
                    Email
                  </Button>
                  <Button
                    onClick={shareText}
                    variant="outline"
                    className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-[#e86c1c] hover:bg-[#e86c1c] hover:text-white"
                  >
                    <MessageSquare className="mr-2 h-4 w-4 text-[#e86c1c]" />{" "}
                    Share via Text
                  </Button>
                  <Button
                    onClick={onPrint}
                    variant="outline"
                    className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-[#e86c1c] hover:bg-[#e86c1c] hover:text-white"
                  >
                    <Printer className="mr-2 h-4 w-4 text-[#e86c1c]" /> Print /
                    PDF
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      )}
    </div>
  );
}
