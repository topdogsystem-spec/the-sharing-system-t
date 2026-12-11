// A single saved-dog card for the multi-dog feeding slide-out. It shows the
// dog's identity, individual feeding cost, and chosen system description.
// Each dog can be on a different nutritional system — the card resolves
// that dog's sizes from the sheet data. The Edit button expands an inline
// form (right inside this card) so the owner can update the dog — including
// weight, activity level, size, system, and supplement toggle — without
// leaving the slide-out. The Save button sits at the bottom of that expanded
// form, next to the fields being edited.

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
    <div className="rounded-lg border border-border/60 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{dog.petName}</p>
          <p className="text-xs text-muted-foreground">
            {dog.breed || "—"} · {dog.age || "—"} yrs · {dog.sex}
          </p>
          <p className="mt-1 text-sm font-semibold text-primary">
            ${fmt(dog.dailyCost)}/day · ${fmt(dog.monthlyCost)}/mo
          </p>
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {sys?.shortName ?? "—"} · {systemDesc}
          </p>
          {dog.dailyCups > 0 && (
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Cups Per Day: {fmt(dog.dailyCups)}
            </p>
          )}
          {dog.autoshipDays > 0 && (
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Autoship every {dog.autoshipDays} days
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={toggleEdit}
            title={`Edit ${dog.petName}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0">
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
        <div className="mt-3 space-y-3 border-t border-border/40 pt-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Pet's Name</Label>
              <Input
                value={form.petName}
                onChange={(e) => set("petName", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Breed</Label>
              <Input
                value={form.breed}
                onChange={(e) => set("breed", e.target.value)}
                list="dog-breed-list-edit"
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
              <Label className="text-xs">Age (years)</Label>
              <Input
                value={form.age}
                onChange={(e) => set("age", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Sex</Label>
              <RadioGroup
                value={form.sex}
                onValueChange={(v) => set("sex", v as "Male" | "Female")}
                className="flex gap-4 pt-1.5"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Male" id={`ed-sex-m-${dog.id}`} />
                  <Label htmlFor={`ed-sex-m-${dog.id}`} className="font-normal">
                    Male
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Female" id={`ed-sex-f-${dog.id}`} />
                  <Label htmlFor={`ed-sex-f-${dog.id}`} className="font-normal">
                    Female
                  </Label>
                </div>
              </RadioGroup>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Weight (lbs)</Label>
              <Input
                type="number"
                inputMode="decimal"
                value={form.weight}
                onChange={(e) => set("weight", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Activity Level</Label>
              <Select
                value={form.activityLevel}
                onValueChange={(v) => set("activityLevel", v)}
              >
                <SelectTrigger className="h-9">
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
            <Label className="text-xs">Nutritional System</Label>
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
              <SelectTrigger className="h-9">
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
            <Label className="text-xs">Size System</Label>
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
                  />
                  <Label
                    htmlFor={`ed-size-${dog.id}-${s.label}`}
                    className="font-normal"
                  >
                    {s.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Include Companion Supplement?</Label>
            <RadioGroup
              value={form.showSupplement ? "yes" : "no"}
              onValueChange={(v) => set("showSupplement", v === "yes")}
              className="flex gap-4 pt-1.5"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="yes" id={`ed-supp-y-${dog.id}`} />
                <Label htmlFor={`ed-supp-y-${dog.id}`} className="font-normal">
                  Yes
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="no" id={`ed-supp-n-${dog.id}`} />
                <Label htmlFor={`ed-supp-n-${dog.id}`} className="font-normal">
                  No
                </Label>
              </div>
            </RadioGroup>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={save}>
              Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
