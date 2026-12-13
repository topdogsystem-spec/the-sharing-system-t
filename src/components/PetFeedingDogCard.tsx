// A single saved-dog card for the saved-pets panel inside the calculator. It
// shows the dog's identity, individual feeding cost, and chosen system
// description. Each dog can be on a different nutritional system — the card
// resolves that dog's sizes from the sheet data. The Edit button expands an
// inline form (right inside this card) so the owner can update the dog —
// including weight, activity level, size, system, and supplement toggle —
// without leaving the panel. The Save button sits at the bottom of that
// expanded form, next to the fields being edited.
//
// Styling follows the calculator card it sits in: dark surface, white text,
// orange accents.

import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  useFeedingList,
  type FeedingDog,
  type FeedingDogWithCost,
} from "@/hooks/useFeedingList";
import { ACTIVITY_LABELS } from "@/lib/calculator-math";
import type { SheetData } from "@/hooks/useSheetData";
import {
  NUTRITIONAL_SYSTEMS,
  getSystemByGroup,
  normalizeSystemGroup,
} from "@/lib/nutritional-systems";
import { DOG_BREEDS } from "@/lib/dog-breeds";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

// Shared dark-surface field styling so the edit form matches the calculator.
const fieldClass =
  "border-white/15 bg-black/25 text-white placeholder:text-white/40 focus-visible:ring-1 focus-visible:ring-white/30";
const labelClass = "text-xs text-white/70";
const radioClass =
  "border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c]";

type EditForm = Omit<FeedingDog, "id">;

export type PetFeedingDogCardProps = {
  dog: FeedingDogWithCost;
  sheet: SheetData;
  updateDog: ReturnType<typeof useFeedingList>["updateDog"];
  deleteDog: ReturnType<typeof useFeedingList>["deleteDog"];
};

export function PetFeedingDogCard({
  dog,
  sheet,
  updateDog,
  deleteDog,
}: PetFeedingDogCardProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>({
    petName: dog.petName,
    breed: dog.breed,
    age: dog.age,
    sex: dog.sex,
    weight: dog.weight,
    activityLevel: dog.activityLevel,
    size: dog.size,
    systemGroup: dog.systemGroup,
    productId: dog.productId,
    showSupplement: dog.showSupplement,
  });

  function toggleEdit() {
    if (editing) {
      setEditing(false);
      return;
    }
    setForm({ ...dog });
    setEditing(true);
  }

  function set<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function save() {
    if (!form.petName.trim()) {
      toast.error("Pet name is required.");
      return;
    }
    if (!form.weight || parseFloat(form.weight) <= 0) {
      toast.error("Enter a valid weight.");
      return;
    }
    if (!form.activityLevel) {
      toast.error("Select an activity level.");
      return;
    }
    updateDog(dog.id, form);
    toast.success(`${form.petName} updated.`);
    setEditing(false);
  }

  // Resolve this dog's own system sizes for the edit form.
  const normalizedGroup = normalizeSystemGroup(dog.systemGroup);
  const availableSizes = sheet.getSizes(normalizedGroup);
  const sys = getSystemByGroup(normalizedGroup);
  const sizeRow = availableSizes.find((s) => s.label === dog.size);
  const bagWeight = sizeRow?.bagWeightLbs ?? sys?.bagWeightLbs ?? 8;
  const count = dog.size.toLowerCase().includes("small")
    ? 45
    : dog.size.toLowerCase().includes("xl")
      ? 135
      : 90;
  const systemDesc = dog.showSupplement
    ? `${bagWeight || "—"}LB BAG & ${count}CT SUPPLEMENT`
    : `${bagWeight || "—"}LB BAG`;

  // When the system changes in the edit form, load that system's sizes.
  const formSizes = sheet.getSizes(form.systemGroup);

  return (
    <div className="rounded-lg border border-white/15 bg-white/5 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-white">{dog.petName}</p>
          <p className="text-xs text-white/60">
            {dog.breed || "—"} · {dog.age || "—"} yrs · {dog.sex}
          </p>
          <p className="mt-1 text-sm font-semibold text-[#e86c1c]">
            ${fmt(dog.dailyCost)}/day · ${fmt(dog.monthlyCost)}/mo
          </p>
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
            {sys?.shortName ?? "—"} · {systemDesc}
          </p>
          {dog.dailyCups > 0 && (
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
              Cups Per Day: {fmt(dog.dailyCups)}
            </p>
          )}
          {dog.autoshipDays > 0 && (
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
              Autoship every {dog.autoshipDays} days
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-white/70 hover:bg-white/10 hover:text-white"
            onClick={toggleEdit}
            title={`Edit ${dog.petName}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {dog.petName}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will remove {dog.petName} from the feeding list.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    deleteDog(dog.id);
                    toast.success(`${dog.petName} removed.`);
                  }}
                >
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Inline edit form — expands right inside this card */}
      {editing && (
        <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className={labelClass}>Pet&rsquo;s Name</Label>
              <Input
                value={form.petName}
                onChange={(e) => set("petName", e.target.value)}
                className={fieldClass}
              />
            </div>
            <div className="space-y-1">
              <Label className={labelClass}>Breed</Label>
              <Input
                value={form.breed}
                onChange={(e) => set("breed", e.target.value)}
                list="dog-breed-list-edit"
                className={fieldClass}
              />
            </div>
          </div>
          <datalist id="dog-breed-list-edit">
            {DOG_BREEDS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className={labelClass}>Age (years)</Label>
              <Input
                value={form.age}
                onChange={(e) => set("age", e.target.value)}
                className={fieldClass}
              />
            </div>
            <div className="space-y-1">
              <Label className={labelClass}>Sex</Label>
              <RadioGroup
                value={form.sex}
                onValueChange={(v) => set("sex", v as "Male" | "Female")}
                className="flex gap-4 pt-1.5"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem
                    value="Male"
                    id={`ed-sex-m-${dog.id}`}
                    className={radioClass}
                  />
                  <Label
                    htmlFor={`ed-sex-m-${dog.id}`}
                    className="font-normal text-white"
                  >
                    Male
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem
                    value="Female"
                    id={`ed-sex-f-${dog.id}`}
                    className={radioClass}
                  />
                  <Label
                    htmlFor={`ed-sex-f-${dog.id}`}
                    className="font-normal text-white"
                  >
                    Female
                  </Label>
                </div>
              </RadioGroup>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className={labelClass}>Weight (lbs)</Label>
              <Input
                type="number"
                inputMode="decimal"
                value={form.weight}
                onChange={(e) => set("weight", e.target.value)}
                className={fieldClass}
              />
            </div>
            <div className="space-y-1">
              <Label className={labelClass}>Activity Level</Label>
              <Select
                value={form.activityLevel}
                onValueChange={(v) => set("activityLevel", v)}
              >
                <SelectTrigger
                  className={`h-9 ${fieldClass}`}
                  aria-label="Activity Level"
                >
                  <SelectValue placeholder="Activity Level" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ACTIVITY_LABELS).map(([val, label]) => (
                    <SelectItem key={val} value={val}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className={labelClass}>Nutritional System</Label>
            <Select
              value={form.systemGroup}
              onValueChange={(v) => {
                set("systemGroup", v);
                const ns = NUTRITIONAL_SYSTEMS.find((s) => s.group === v);
                if (ns) set("productId", ns.productId);
                // Reset size if the new system doesn't have it
                const nsSizes = sheet.getSizes(v);
                if (!nsSizes.some((s) => s.label === form.size)) {
                  set("size", nsSizes[0]?.label ?? "");
                }
              }}
            >
              <SelectTrigger
                className={`h-9 ${fieldClass}`}
                aria-label="Nutritional System"
              >
                <SelectValue placeholder="Select system" />
              </SelectTrigger>
              <SelectContent>
                {NUTRITIONAL_SYSTEMS.map((s) => (
                  <SelectItem key={s.group} value={s.group}>
                    {s.shortName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className={labelClass}>Size System</Label>
            <RadioGroup
              value={form.size}
              onValueChange={(v) => set("size", v)}
              className="flex flex-wrap gap-3 pt-1.5"
            >
              {formSizes.map((s) => (
                <div key={s.label} className="flex items-center gap-2">
                  <RadioGroupItem
                    value={s.label}
                    id={`ed-size-${dog.id}-${s.label}`}
                    className={radioClass}
                  />
                  <Label
                    htmlFor={`ed-size-${dog.id}-${s.label}`}
                    className="font-normal text-white"
                  >
                    {s.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>
          <div className="space-y-1">
            <Label className={labelClass}>Include Companion Supplement?</Label>
            <RadioGroup
              value={form.showSupplement ? "yes" : "no"}
              onValueChange={(v) => set("showSupplement", v === "yes")}
              className="flex gap-4 pt-1.5"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem
                  value="yes"
                  id={`ed-supp-y-${dog.id}`}
                  className={radioClass}
                />
                <Label
                  htmlFor={`ed-supp-y-${dog.id}`}
                  className="font-normal text-white"
                >
                  Yes
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem
                  value="no"
                  id={`ed-supp-n-${dog.id}`}
                  className={radioClass}
                />
                <Label
                  htmlFor={`ed-supp-n-${dog.id}`}
                  className="font-normal text-white"
                >
                  No
                </Label>
              </div>
            </RadioGroup>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
              className="text-white/70 hover:bg-white/10 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={save}
              className="bg-[#e86c1c] text-white hover:opacity-95"
            >
              Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
