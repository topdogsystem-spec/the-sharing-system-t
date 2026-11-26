// Inline compare section + 3-card comparison + benefits + share dialog.
// Extracted from the main calculator to keep file sizes manageable.

import { useState } from "react";
import { toast } from "sonner";
import {
  Info,
  CheckCircle2,
  Share2,
  Copy,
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
    <div className="mt-4 space-y-4 rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="brand" className="text-white/80">
            Your Brand of Food
          </Label>
          <Input
            id="brand"
            list="competitor-brands-list"
            value={state.compareBrand}
            onChange={(e) => handlers.setCompareBrand(e.target.value)}
            placeholder="Start typing…"
            className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
          />
          <datalist id="competitor-brands-list">
            {competitorBrands.map((b) => (
              <option key={b.brand} value={b.brand} />
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <Label htmlFor="kcal" className="text-white/80">
              Calories (Kcal/cup)
            </Label>
            <Dialog>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="text-white/50 hover:text-white"
                >
                  <Info className="h-3 w-3" />
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Where to find calories per cup</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground">
                  Look for the "kcal/cup" or "calories per cup" value printed on
                  the back or side of your dog food bag, usually in the feeding
                  guidelines or guaranteed analysis section.
                </p>
              </DialogContent>
            </Dialog>
          </div>
          <Input
            id="kcal"
            type="number"
            max={999}
            value={state.compareCalories}
            onChange={(e) => handlers.setCompareCalories(e.target.value)}
            placeholder="kcal/cup"
            className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="price" className="text-white/80">
            Price per Bag ($)
          </Label>
          <Input
            id="price"
            type="number"
            value={state.comparePrice}
            onChange={(e) => handlers.setComparePrice(e.target.value)}
            placeholder="$"
            className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="baglbs" className="text-white/80">
            Bag Weight (lbs)
          </Label>
          <Input
            id="baglbs"
            type="number"
            max={99}
            value={state.compareBagWeight}
            onChange={(e) => handlers.setCompareBagWeight(e.target.value)}
            placeholder="lbs"
            className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
          />
        </div>
      </div>

      {hasWeight && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
              {state.compareBrand || "Your Brand"} Daily Cost
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-white/70">
              {competitor.dailyCost !== null
                ? `$${fmt(competitor.dailyCost)}`
                : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
              Our System Daily Cost
            </p>
            <p
              className="mt-1 font-heading text-2xl font-bold tabular-nums"
              style={{ color: accentColor }}
            >
              ${fmt(ourDailyCost)}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/60">
              The Daily Price Difference
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-white/70">
              {competitor.savingsDaily !== null
                ? competitor.savingsDaily > 0
                  ? `-$${fmt(competitor.savingsDaily)}`
                  : `$${fmt(Math.abs(competitor.savingsDaily))}`
                : "—"}
            </p>
          </div>
        </div>
      )}

      {competitor.dailyCost !== null && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="mb-3 text-sm font-semibold text-white">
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
          <ul className="grid gap-2 sm:grid-cols-2">
            {[
              "A matching Companion Supplement with 28+ additional nutrients and enzymes.",
              "A synergistic selection of treats with no conflicting ingredients.",
              "A matching line of pet care products including dental, skin and coat, ear care, and more.",
              "A single trusted source with No Recalls — Ever.",
              `Life's Abundance is employee owned, ${state.compareBrand || "Your Brand"} is owned by ${state.compareOwner || "Unknown"}.`,
            ].map((b) => (
              <li
                key={b}
                className="flex items-start gap-2 text-sm text-white/80"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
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
              className="gap-2 border-white/20 bg-transparent text-white hover:bg-white/10"
            >
              <Share2 className="h-4 w-4" /> Share Calculator Results
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Share Calculator Results</DialogTitle>
            </DialogHeader>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button onClick={copyShareLink} className="gap-2">
                <Copy className="h-4 w-4" /> Copy Link
              </Button>
              <Button onClick={shareEmail} variant="outline" className="gap-2">
                <Mail className="h-4 w-4" /> Share via Email
              </Button>
              <Button onClick={shareText} variant="outline" className="gap-2">
                <MessageSquare className="h-4 w-4" /> Share via Text
              </Button>
              <Button onClick={onPrint} variant="outline" className="gap-2">
                <Printer className="h-4 w-4" /> Print / PDF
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
