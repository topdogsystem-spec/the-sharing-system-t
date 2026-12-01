// "Add a Pet" slide-over for the multi-dog feeding calculator.
// Listens for the `open-pet-profile` window event, which carries the
// calculator's current state (weight, activityLevel, size, dailyCost) as
// `event.detail`. The slide-over shows the list of saved dogs with each dog's
// individual daily + monthly feeding cost and a combined total, plus a form
// reduced to Pet's Name, Breed, Age, Sex (weight/activity/size come from the
// calculator snapshot). Saving a dog returns the user to the calculator to
// add the next one.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Dog } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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
import { useFeedingList, type FeedingDog } from "@/hooks/useFeedingList";
import {
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

type CalcSnapshot = {
  weight: string;
  activityLevel: string;
  size: string;
  dailyCost?: number;
};

const EMPTY: Omit<FeedingDog, "id"> = {
  petName: "",
  breed: "",
  age: "",
  sex: "Male",
  weight: "",
  activityLevel: "",
  size: "",
};

export type PetProfileDialogProps = {
  availableSizes: SizeOption[];
  supplementContainers: SupplementContainer[];
  premiumKcalCup: number;
  premiumBagWeightLbs: number;
  premiumBagPrice: number;
  premiumSystemPrice: number;
  productId?: number;
};

export function PetProfileDialog({
  availableSizes,
  supplementContainers,
  premiumKcalCup,
  premiumBagWeightLbs,
  premiumBagPrice,
  premiumSystemPrice,
  productId,
}: PetProfileDialogProps) {
  const { dogs, addDog, deleteDog, totalDaily, totalMonthly } = useFeedingList({
    availableSizes,
    supplementContainers,
    premiumKcalCup,
    premiumBagWeightLbs,
    premiumBagPrice,
    premiumSystemPrice,
    productId,
  });

  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<CalcSnapshot | null>(null);
  const [form, setForm] = useState<Omit<FeedingDog, "id">>(EMPTY);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as CalcSnapshot | null;
      setSnapshot(detail ?? null);
      setForm(EMPTY);
      setOpen(true);
    };
    window.addEventListener("open-pet-profile", handler);
    return () => window.removeEventListener("open-pet-profile", handler);
  }, []);

  function save() {
    if (!form.petName.trim()) {
      toast.error("Pet name is required.");
      return;
    }
    if (!snapshot || !snapshot.weight || !snapshot.activityLevel) {
      toast.error("Enter your dog's weight and activity level first.");
      return;
    }
    addDog({
      ...form,
      weight: snapshot.weight,
      activityLevel: snapshot.activityLevel,
      size: snapshot.size,
    });
    toast.success(`${form.petName} added.`);
    setForm(EMPTY);
    // Return to the calculator to add the next dog.
    setOpen(false);
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Dog className="h-5 w-5" /> Add a Pet
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {/* Saved dogs list with individual + total costs */}
          {dogs.length > 0 && (
            <div className="space-y-2">
              {dogs.map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{d.petName}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.breed || "—"} · {d.age || "—"} yrs · {d.sex} ·{" "}
                        {d.weight} lbs · {d.size}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-primary">
                        ${fmt(d.dailyCost)}/day · ${fmt(d.monthlyCost)}/mo
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            Remove {d.petName}?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            This will remove {d.petName} from the feeding list.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => {
                              deleteDog(d.id);
                              toast.success(`${d.petName} removed.`);
                            }}
                          >
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              ))}

              {/* Combined totals */}
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Total Feeding Cost — All Dogs
                </p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Daily</span>
                  <span className="font-heading text-xl font-bold text-primary">
                    ${fmt(totalDaily)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Monthly</span>
                  <span className="font-heading text-xl font-bold text-primary">
                    ${fmt(totalMonthly)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Add form — reduced fields. Weight/activity/size come from the
              calculator snapshot captured when the dialog opened. */}
          <div className="space-y-3 rounded-lg border border-border/60 p-4">
            <p className="text-sm font-semibold">Add Another Pet</p>
            {snapshot && (
              <p className="text-xs text-muted-foreground">
                Using calculator: {snapshot.weight} lbs · {snapshot.size} size
              </p>
            )}
            <div className="space-y-1">
              <Label>Pet's Name</Label>
              <Input
                value={form.petName}
                onChange={(e) => set("petName", e.target.value)}
                placeholder="e.g. Buddy"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Breed</Label>
                <Input
                  value={form.breed}
                  onChange={(e) => set("breed", e.target.value)}
                  placeholder="e.g. Lab"
                />
              </div>
              <div className="space-y-1">
                <Label>Age (years)</Label>
                <Input
                  value={form.age}
                  onChange={(e) => set("age", e.target.value)}
                  placeholder="e.g. 3"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Sex</Label>
              <RadioGroup
                value={form.sex}
                onValueChange={(v) => set("sex", v as "Male" | "Female")}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Male" id="fd-sex-m" />
                  <Label htmlFor="fd-sex-m" className="font-normal">
                    Male
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Female" id="fd-sex-f" />
                  <Label htmlFor="fd-sex-f" className="font-normal">
                    Female
                  </Label>
                </div>
              </RadioGroup>
            </div>
          </div>
        </div>

        <SheetFooter className="mt-4 flex-wrap gap-2">
          <Button onClick={save} className="gap-1.5">
            <Plus className="h-4 w-4" /> Save & Add Another
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
