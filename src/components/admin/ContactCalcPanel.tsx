// The Calc Stats tab of a contact's engagement panel.
//
// Two ways a calculator plan lands on a prospect, both shown here:
//   - the member fills in the pet (and the current-brand comparison) on the
//     prospect's behalf, then shares the calculator so the prospect can price
//     it themselves;
//   - the prospect saves their own pet inside that shared calculator, which
//     writes the plan back to this contact.
//
// Whatever is on file is listed first, so the member can see at a glance what
// the prospect is evaluating.

import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import {
  Calculator,
  Check,
  Loader2,
  Pencil,
  Plus,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { saveContactCalculatorPlan } from "@/lib/contact-calculator.functions";
import { mintShareBundle } from "@/lib/share-bundles.functions";
import { copyText } from "@/lib/clipboard";
import { contactFullName, type ContactWithStats } from "@/lib/contact-types";
import {
  ACTIVITY_OPTIONS,
  BAG_SIZES,
  CALCULATOR_PAGE_ID,
  SYSTEM_OPTIONS,
  authorLabel,
  blankCalculatorDraft,
  compareSummary,
  draftFromPlan,
  petSummary,
  planFromDraft,
  type CalculatorDraft,
} from "@/lib/contact-calculator";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const field = (id: string, label: string, node: React.ReactNode) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {node}
  </div>
);

export function ContactCalcPanel({
  contact,
  onChanged,
}: {
  contact: ContactWithStats;
  onChanged: () => void;
}) {
  const savePlanFn = useServerFn(saveContactCalculatorPlan);
  const mintBundle = useServerFn(mintShareBundle);

  const record = contact.calculator ?? null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CalculatorDraft>(() =>
    draftFromPlan(record?.plan),
  );
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);

  const set = <K extends keyof CalculatorDraft>(
    key: K,
    value: CalculatorDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const openForm = () => {
    setDraft(draftFromPlan(record?.plan));
    setEditing(true);
  };

  const save = async () => {
    const plan = planFromDraft(draft, record?.plan);
    if (!plan) {
      toast.error("Add the pet's name and weight first.");
      return;
    }
    setSaving(true);
    try {
      const result = await savePlanFn({
        data: { contactId: contact.id, plan },
      });
      if (!result.ok) {
        toast.error("Could not save the calculator plan.");
        return;
      }
      toast.success("Calculator plan saved");
      setEditing(false);
      onChanged();
    } catch {
      toast.error("Could not save the calculator plan.");
    } finally {
      setSaving(false);
    }
  };

  // Shares the calculator on its own, attributed to this contact, so anything
  // the prospect saves inside it comes straight back here.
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
      const url = `${window.location.origin}/b/${token}`;
      const copied = await copyText(url);
      toast.success(
        copied
          ? `Calculator link for ${contactFullName(contact)} copied`
          : "Calculator link ready",
      );
      onChanged();
    } catch {
      toast.error("Could not create the calculator link.");
    } finally {
      setSharing(false);
    }
  };

  const compare = compareSummary(record?.plan.compare);

  return (
    <div className="space-y-3">
      {record ? (
        <div className="rounded-lg border border-border/60 bg-card px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Pet on file
            </p>
            <p className="text-[11px] text-muted-foreground">
              {authorLabel(record.updatedBy)} ·{" "}
              {formatDistanceToNow(new Date(record.savedAt), {
                addSuffix: true,
              })}
            </p>
          </div>
          <ul className="mt-2 space-y-1.5">
            {record.plan.pets.map((pet) => (
              <li key={pet.petName} className="text-sm">
                <span className="font-semibold">{pet.petName}</span>
                <span className="block text-xs text-muted-foreground">
                  {petSummary(pet)}
                </span>
              </li>
            ))}
          </ul>
          {compare && (
            <p className="mt-2 text-xs text-muted-foreground">{compare}</p>
          )}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          No calculator plan yet. Enter {contact.firstName}'s pet and share the
          calculator so they can price it themselves.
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
        <Button
          size="sm"
          variant="outline"
          onClick={() => (editing ? setEditing(false) : openForm())}
        >
          {editing ? (
            <X className="mr-1.5 h-4 w-4" />
          ) : record ? (
            <Pencil className="mr-1.5 h-4 w-4" />
          ) : (
            <Plus className="mr-1.5 h-4 w-4" />
          )}
          {editing ? "Close" : record ? "Edit details" : "Enter pet details"}
        </Button>
      </div>

      {editing && (
        <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {field(
              `calc-${contact.id}-name`,
              "Pet name",
              <Input
                id={`calc-${contact.id}-name`}
                value={draft.petName}
                onChange={(e) => set("petName", e.target.value)}
                placeholder="Bella"
              />,
            )}
            {field(
              `calc-${contact.id}-breed`,
              "Breed",
              <Input
                id={`calc-${contact.id}-breed`}
                value={draft.breed}
                onChange={(e) => set("breed", e.target.value)}
                placeholder="Labrador"
              />,
            )}
            {field(
              `calc-${contact.id}-age`,
              "Age",
              <Input
                id={`calc-${contact.id}-age`}
                value={draft.age}
                onChange={(e) => set("age", e.target.value)}
                placeholder="3 years"
              />,
            )}
            {field(
              `calc-${contact.id}-sex`,
              "Sex",
              <Select
                value={draft.sex}
                onValueChange={(v) => set("sex", v as "Male" | "Female")}
              >
                <SelectTrigger id={`calc-${contact.id}-sex`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Female">Female</SelectItem>
                  <SelectItem value="Male">Male</SelectItem>
                </SelectContent>
              </Select>,
            )}
            {field(
              `calc-${contact.id}-weight`,
              "Weight (lb)",
              <Input
                id={`calc-${contact.id}-weight`}
                value={draft.weight}
                onChange={(e) => set("weight", e.target.value)}
                inputMode="decimal"
                placeholder="45"
              />,
            )}
            {field(
              `calc-${contact.id}-activity`,
              "Activity",
              <Select
                value={draft.activityLevel}
                onValueChange={(v) => set("activityLevel", v)}
              >
                <SelectTrigger id={`calc-${contact.id}-activity`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTIVITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>,
            )}
            {field(
              `calc-${contact.id}-size`,
              "Bag size",
              <Select value={draft.size} onValueChange={(v) => set("size", v)}>
                <SelectTrigger id={`calc-${contact.id}-size`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BAG_SIZES.map((size) => (
                    <SelectItem key={size} value={size}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>,
            )}
            {field(
              `calc-${contact.id}-system`,
              "Food system",
              <Select
                value={draft.systemGroup}
                onValueChange={(v) => set("systemGroup", v)}
              >
                <SelectTrigger id={`calc-${contact.id}-system`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SYSTEM_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>,
            )}
          </div>

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={draft.showSupplement}
              onCheckedChange={(v) => set("showSupplement", v === true)}
            />
            Include the supplement
          </label>

          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            What they feed now
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {field(
              `calc-${contact.id}-brand`,
              "Brand",
              <Input
                id={`calc-${contact.id}-brand`}
                value={draft.compareBrand}
                onChange={(e) => set("compareBrand", e.target.value)}
                placeholder="Purina Pro Plan"
              />,
            )}
            {field(
              `calc-${contact.id}-owner`,
              "Made by",
              <Input
                id={`calc-${contact.id}-owner`}
                value={draft.compareOwner}
                onChange={(e) => set("compareOwner", e.target.value)}
                placeholder="Nestlé"
              />,
            )}
            {field(
              `calc-${contact.id}-calories`,
              "Calories/cup",
              <Input
                id={`calc-${contact.id}-calories`}
                value={draft.compareCalories}
                onChange={(e) => set("compareCalories", e.target.value)}
                inputMode="numeric"
                placeholder="380"
              />,
            )}
            {field(
              `calc-${contact.id}-price`,
              "Price/bag",
              <Input
                id={`calc-${contact.id}-price`}
                value={draft.comparePrice}
                onChange={(e) => set("comparePrice", e.target.value)}
                inputMode="decimal"
                placeholder="54.99"
              />,
            )}
            {field(
              `calc-${contact.id}-bag`,
              "Bag weight (lb)",
              <Input
                id={`calc-${contact.id}-bag`}
                value={draft.compareBagWeight}
                onChange={(e) => set("compareBagWeight", e.target.value)}
                inputMode="decimal"
                placeholder="30"
              />,
            )}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Button size="sm" onClick={() => void save()} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Check className="mr-1.5 h-4 w-4" />
              )}
              Save plan
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {!record && !editing && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
          Anything the prospect saves in the shared calculator lands here.
        </p>
      )}
    </div>
  );
}
