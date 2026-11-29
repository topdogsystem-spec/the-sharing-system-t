// Inline compare section + 3-card comparison + benefits + share dialog.
// Extracted from the main calculator to keep file sizes manageable.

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

export function CalculatorCompareSection({
  state,
  handlers,
  competitorBrands,
  hasWeight,
  competitor,
  ourDailyCost,
  accentColor,
  shareUrl,
  buyNowUrl,
  fieldRepId,
  onPrint,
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
  accentColor: string;
  shareUrl: string;
  buyNowUrl: string;
  fieldRepId: string;
  onPrint: () => void;
}) {
  const [showShare, setShowShare] = useState(false);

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
    <div className="mt-4 w-full animate-in fade-in slide-in-from-top-4 duration-300 space-y-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-left">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="brand"
            className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]"
          >
            Your Brand of Food
          </Label>
          <Input
            id="brand"
            list="competitor-brands-list"
            value={state.compareBrand}
            onChange={(e) => handlers.setCompareBrand(e.target.value)}
            placeholder="e.g. Purina Pro Plan"
            className="h-9 border-white/20 bg-white/10 text-white placeholder:text-white/40"
          />
          <datalist id="competitor-brands-list">
            {competitorBrands.map((b) => (
              <option key={b.brand} value={b.brand} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="kcal"
            className="mb-1 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]"
          >
            Calories (Kcal/cup)
            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="animate-scale-pulse text-primary hover:text-white"
                >
                  <Info className="h-3 w-3" />
                </button>
              </DialogTrigger>
              <DialogContent className="z-[100] flex w-[90vw] max-w-[400px] flex-col items-center border-primary/20 p-4 shadow-xl">
                <DialogHeader>
                  <DialogTitle>Where to find calories per cup</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground">
                  Find this on your pet&rsquo;s bag of food.
                </p>
              </DialogContent>
            </Dialog>
          </Label>
          <Input
            id="kcal"
            type="number"
            max={999}
            value={state.compareCalories}
            onChange={(e) => handlers.setCompareCalories(e.target.value)}
            placeholder="e.g. 350"
            className="h-9 border-white/20 bg-white/10 text-white placeholder:text-white/40"
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="price"
            className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]"
          >
            Price per Bag ($)
          </Label>
          <Input
            id="price"
            type="number"
            max={500}
            value={state.comparePrice}
            onChange={(e) => handlers.setComparePrice(e.target.value)}
            placeholder="e.g. 59.99"
            className="h-9 border-white/20 bg-white/10 text-white placeholder:text-white/40"
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="baglbs"
            className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]"
          >
            Bag Weight (lbs)
          </Label>
          <Input
            id="baglbs"
            type="number"
            max={99}
            value={state.compareBagWeight}
            onChange={(e) => handlers.setCompareBagWeight(e.target.value)}
            placeholder="e.g. 30"
            className="h-9 border-white/20 bg-white/10 text-white placeholder:text-white/40"
          />
        </div>
      </div>

      {hasWeight && (
        <div className="grid gap-2 border-t border-white/10 pt-2 md:grid-cols-3">
          <div className="flex flex-col items-center justify-center rounded-xl bg-black/20 p-4 text-center">
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]">
              {state.compareBrand || "Your Brand"} Daily Cost
            </p>
            <p className="text-3xl font-extrabold tabular-nums text-white/20">
              {competitor.dailyCost !== null
                ? `$${fmt(competitor.dailyCost)}`
                : "$0.00"}
            </p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-xl bg-black/20 p-4 text-center">
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]">
              Our System Daily Cost
            </p>
            <p
              className="text-3xl font-extrabold tabular-nums"
              style={{ color: accentColor }}
            >
              ${fmt(ourDailyCost)}
            </p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-xl bg-black/20 p-4 text-center">
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-white/60 md:text-[10px]">
              The Daily Price Difference
            </p>
            <p
              className="text-3xl font-extrabold tabular-nums"
              style={{
                color:
                  competitor.savingsDaily !== null
                    ? accentColor
                    : "rgb(255 255 255 / 0.2)",
              }}
            >
              {competitor.savingsDaily !== null
                ? competitor.savingsDaily > 0
                  ? `-$${fmt(competitor.savingsDaily)}`
                  : `$${fmt(Math.abs(competitor.savingsDaily))}`
                : "$0.00"}
            </p>
          </div>
        </div>
      )}

      {competitor.dailyCost !== null && (
        <div className="rounded-xl border border-white/10 bg-black/20 p-6">
          <p className="mb-4 text-center text-xl font-bold text-white">
            {competitor.savingsDaily !== null && competitor.savingsDaily < 0
              ? `For only $${fmt(
                  Math.abs(competitor.savingsDaily),
                )} more, Life's Abundance offers these benefits`
              : competitor.savingsDaily !== null && competitor.savingsDaily > 0
                ? `Life's Abundance costs $${fmt(
                    competitor.savingsDaily,
                  )} less and offers these benefits`
                : "Life's Abundance offers these benefits:"}
          </p>
          <ul className="mx-auto w-fit space-y-3 text-left text-white/80">
            {[
              "A matching Companion Supplement with 28+ additional nutrients and enzymes.",
              "A synergistic selection of treats with no conflicting ingredients.",
              "A matching line of pet care products including dental, skin and coat, ear care, and more.",
              "A single trusted source with No Recalls — Ever.",
              `Life's Abundance is employee owned, ${state.compareBrand || "Your Brand"} is owned by ${state.compareOwner || "Unknown"}.`,
            ].map((b) => (
              <li key={b} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#4ca626]" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Dialog open={showShare} onOpenChange={setShowShare}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className="h-10 gap-2 rounded-full border-transparent bg-white/10 text-sm font-semibold text-white shadow-xs hover:bg-white/20"
            >
              <Share2 className="h-4 w-4" /> Share Calculator Results
            </Button>
          </DialogTrigger>
          <DialogContent className="border border-white/10 bg-[#1b2e30] shadow-2xl sm:max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <Share2 className="h-6 w-6 text-primary" />
                <DialogTitle className="text-2xl font-bold text-white">
                  Share Results
                </DialogTitle>
              </div>
              <p className="text-sm text-white/60">
                Share this calculator result with a friend.
              </p>
            </DialogHeader>
            <div className="flex flex-col gap-3 py-4">
              <Button
                onClick={copyShareLink}
                className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-primary hover:bg-primary hover:text-white"
              >
                <Link2 className="mr-2 h-4 w-4 text-primary" /> Copy Link
              </Button>
              <Button
                onClick={shareEmail}
                variant="outline"
                className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-primary hover:bg-primary hover:text-white"
              >
                <Mail className="mr-2 h-4 w-4 text-primary" /> Share via Email
              </Button>
              <Button
                onClick={shareText}
                variant="outline"
                className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-primary hover:bg-primary hover:text-white"
              >
                <MessageSquare className="mr-2 h-4 w-4 text-primary" /> Share
                via Text
              </Button>
              <Button
                onClick={onPrint}
                variant="outline"
                className="h-14 w-full justify-start rounded-xl border border-white/10 bg-white/5 px-6 text-base font-semibold text-white hover:border-primary hover:bg-primary hover:text-white"
              >
                <Printer className="mr-2 h-4 w-4 text-primary" /> Print / PDF
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Button asChild className="gap-2">
          <a
            href={
              buyNowUrl && buyNowUrl !== "#"
                ? buyNowUrl
                : `https://lifesabundance.com/Home.aspx?realname=${encodeURIComponent(fieldRepId)}`
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            Buy Now
          </a>
        </Button>
      </div>
    </div>
  );
}
