// "Add a Pet" slide-over for the multi-dog feeding calculator.
// Listens for the `open-pet-profile` window event, which carries the
// calculator's current state (weight, activityLevel, size, dailyCost) as
// `event.detail`. The slide-over shows the list of saved dogs with each dog's
// individual daily + monthly feeding cost and a combined total, plus a form
// reduced to Pet's Name, Breed, Age, Sex (weight/activity/size come from the
// calculator snapshot). Saving a dog returns the user to the calculator to
// add the next one. Each saved dog has an Edit button that pulls its values
// back into the calculator via a `refill-calculator` event. After all dogs
// are entered, a combined-bag optimization offer is shown that recommends a
// larger bag to feed all dogs more economically.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Dog, Pencil, PackageCheck } from "lucide-react";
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
  recommendSize,
  calculateDailyCost,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

// A curated list of common dog breeds for the breed <datalist>.
const DOG_BREEDS = [
  "Labrador Retriever",
  "Golden Retriever",
  "French Bulldog",
  "German Shepherd",
  "Poodle",
  "Bulldog",
  "Beagle",
  "Rottweiler",
  "Dachshund",
  "Yorkshire Terrier",
  "Boxer",
  "Siberian Husky",
  "Great Dane",
  "Doberman Pinscher",
  "Australian Shepherd",
  "Miniature Schnauzer",
  "Cavalier King Charles Spaniel",
  "Shih Tzu",
  "Border Collie",
  "Bernese Mountain Dog",
  "Boston Terrier",
  "Havanese",
  "English Springer Spaniel",
  "Shetland Sheepdog",
  "Cocker Spaniel",
  "Belgian Malinois",
  "Chihuahua",
  "Pomeranian",
  "Pug",
  "Saint Bernard",
  "Newfoundland",
  "Bichon Frise",
  "Whippet",
  "Greyhound",
  "Vizsla",
  "Maltese",
  "Weimaraner",
  "Cane Corso",
  "Pembroke Welsh Corgi",
  "Cardigan Welsh Corgi",
  "Mastiff",
  "Bloodhound",
  "Portuguese Water Dog",
  "Wheaten Terrier",
  "West Highland White Terrier",
  "Scottish Terrier",
  "Basset Hound",
  "English Cocker Spaniel",
  "Australian Cattle Dog",
  "Brittany",
  "Papillon",
  "Borzoi",
  "English Setter",
  "German Shorthaired Pointer",
  "Tibetan Terrier",
  "Norwegian Elkhound",
  "Saluki",
  "Irish Setter",
  "Old English Sheepdog",
  "Giant Schnauzer",
  "Staffordshire Bull Terrier",
  "American Staffordshire Terrier",
  "Bull Terrier",
  "Australian Terrier",
  "Border Terrier",
  "Cairn Terrier",
  "Norwich Terrier",
  "Norfolk Terrier",
  "Dandie Dinmont Terrier",
  "Skye Terrier",
  "Sealyham Terrier",
  "Lakeland Terrier",
  "Wire Fox Terrier",
  "Smooth Fox Terrier",
  "Airedale Terrier",
  "Bedlington Terrier",
  "Kerry Blue Terrier",
  "Soft Coated Wheaten Terrier",
  "Irish Terrier",
  "Manchester Terrier",
  "Glen of Imaal Terrier",
  "Cesky Terrier",
  "Russell Terrier",
  "Toy Fox Terrier",
  "Tenterfield Terrier",
  "Miniature Pinscher",
  "Affenpinscher",
  "Brussels Griffon",
  "Italian Greyhound",
  "Toy Manchester Terrier",
  "Chinese Crested",
  "Coton de Tulear",
  "Dalmatian",
  "German Wirehaired Pointer",
  "Wirehaired Pointing Griffon",
  "Chesapeake Bay Retriever",
  "Curly-Coated Retriever",
  "Flat-Coated Retriever",
  "Nova Scotia Duck Tolling Retriever",
  "Wirehaired Vizsla",
  "Spinone Italiano",
  "Bracco Italiano",
  "Stabyhound",
  "Wetterhoun",
  "Kooikerhondje",
  "Barbet",
  "Irish Water Spaniel",
  "American Water Spaniel",
  "Boykin Spaniel",
  "Clumber Spaniel",
  "Field Spaniel",
  "Sussex Spaniel",
  "Welsh Springer Spaniel",
  "Kuvasz",
  "Komondor",
  "Polish Lowland Sheepdog",
  "Mudi",
  "Puli",
  "Pumi",
  "Bergamasco Sheepdog",
  "Sloughi",
  "Azawakh",
  "Afghan Hound",
  "Ibizan Hound",
  "Pharaoh Hound",
  "Cirneco dell'Etna",
  "Norwegian Lundehund",
  "Finnish Spitz",
  "Keeshond",
  "Schipperke",
  "Tibetan Spaniel",
  "Tibetan Mastiff",
  "Chow Chow",
  "Shar-Pei",
  "Akita",
  "Shiba Inu",
  "Kishu Ken",
  "Shikoku",
  "Hokkaido",
  "Korean Jindo",
  "Thai Ridgeback",
  "Alaskan Klee Kai",
  "Alaskan Malamute",
  "Samoyed",
  "Canadian Eskimo Dog",
  "Greenland Dog",
  "Siberian Laika",
  "East Siberian Laika",
  "West Siberian Laika",
  "Russian-European Laika",
  "Karelian Bear Dog",
  "Russo-European Laika",
  "Yakutian Laika",
];

type CalcSnapshot = {
  weight: string;
  activityLevel: string;
  size: string;
  dailyCost?: number;
  showSupplement?: boolean;
};

const EMPTY: Omit<FeedingDog, "id"> = {
  petName: "",
  breed: "",
  age: "",
  sex: "Male",
  weight: "",
  activityLevel: "",
  size: "",
  showSupplement: true,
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
  const { dogs, addDog, updateDog, deleteDog, totalDaily, totalMonthly } =
    useFeedingList({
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
  // When set, the next save updates this dog in place instead of adding new.
  const [editingId, setEditingId] = useState<string | null>(null);

  const hasValidInputs = Boolean(
    snapshot &&
    snapshot.weight &&
    parseFloat(snapshot.weight) > 0 &&
    snapshot.activityLevel &&
    snapshot.activityLevel.trim() !== "",
  );
  const showAddForm = Boolean(editingId || hasValidInputs);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as CalcSnapshot | null;
      setSnapshot(detail ?? null);
      // Don't reset the form if we're editing — editDog already pre-filled it.
      if (!editingId) setForm(EMPTY);
      setOpen(true);
    };
    window.addEventListener("open-pet-profile", handler);
    return () => window.removeEventListener("open-pet-profile", handler);
  }, [editingId]);

  function save() {
    if (!form.petName.trim()) {
      toast.error("Pet name is required.");
      return;
    }
    if (!snapshot || !snapshot.weight || !snapshot.activityLevel) {
      toast.error("Enter your dog's weight and activity level first.");
      return;
    }
    if (editingId) {
      updateDog(editingId, {
        ...form,
        weight: snapshot.weight,
        activityLevel: snapshot.activityLevel,
        size: snapshot.size,
        showSupplement: snapshot.showSupplement ?? true,
      });
      toast.success(`${form.petName} updated.`);
      setEditingId(null);
    } else {
      addDog({
        ...form,
        weight: snapshot.weight,
        activityLevel: snapshot.activityLevel,
        size: snapshot.size,
        showSupplement: snapshot.showSupplement ?? true,
      });
      toast.success(`${form.petName} added.`);
    }
    setForm(EMPTY);
    // Return to the calculator to add the next dog.
    setOpen(false);
    // Clear the calculator so the previous dog's values don't linger.
    window.dispatchEvent(new CustomEvent("clear-calculator"));
  }

  // Pull a saved dog's values back into the calculator for editing.
  // Sets the editingId so the next Save updates this dog in place.
  function editDog(d: FeedingDog) {
    setEditingId(d.id);
    setSnapshot({
      weight: d.weight,
      activityLevel: d.activityLevel,
      size: d.size,
      showSupplement: d.showSupplement,
    });
    setForm({
      petName: d.petName,
      breed: d.breed,
      age: d.age,
      sex: d.sex,
      weight: d.weight,
      activityLevel: d.activityLevel,
      size: d.size,
      showSupplement: d.showSupplement,
    });
    window.dispatchEvent(
      new CustomEvent("refill-calculator", {
        detail: {
          weight: d.weight,
          activityLevel: d.activityLevel,
          size: d.size,
          showSupplement: d.showSupplement,
        },
      }),
    );
    setOpen(false);
    toast.info(`Loaded ${d.petName} into the calculator. Adjust and re-save.`);
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  // --- Combined-bag optimization ---
  // When all dogs are entered (>=2), compute the combined weight and
  // recommend the largest bag that fits them all more economically than
  // feeding each dog from its own individually-sized bag.
  const combinedOffer = (() => {
    if (dogs.length < 2) return null;
    const totalWeightLbs = dogs.reduce(
      (sum, d) => sum + (parseFloat(d.weight) || 0),
      0,
    );
    if (totalWeightLbs <= 0) return null;
    const recSize = recommendSize(totalWeightLbs);
    if (!recSize) return null;
    // Find the recommended size row in availableSizes; fall back to the
    // largest available size.
    const sizeRow =
      availableSizes.find((s) => s.label === recSize) ??
      [...availableSizes].sort(
        (a, b) => (b.bagWeightLbs || 0) - (a.bagWeightLbs || 0),
      )[0];
    if (!sizeRow) return null;

    // Per-dog cost (sum of individual costs) — already computed in dogs.
    const perDogDaily = totalDaily;

    // Combined cost: feed all dogs from the one recommended larger bag.
    // Total daily calories across all dogs, divided by the larger bag's
    // kcal/cup and priced at the larger bag's per-serving cost.
    let combinedDaily = 0;
    for (const d of dogs) {
      const res = calculateDailyCost(
        d.weight,
        d.activityLevel,
        sizeRow.kcalCup || premiumKcalCup,
        sizeRow.bagWeightLbs || premiumBagWeightLbs,
        sizeRow.bagPrice || premiumBagPrice,
        premiumSystemPrice,
        sizeRow.label,
        supplementContainers,
        productId,
      );
      // Respect each dog's saved supplement toggle in the combined offer too.
      combinedDaily += res
        ? d.showSupplement
          ? res.dailyCost
          : res.foodDailyCost
        : 0;
    }

    const savingsDaily = perDogDaily - combinedDaily;
    const savingsMonthly = savingsDaily * 30;
    const perDogMonthly = totalMonthly;
    const combinedMonthly = combinedDaily * 30;

    return {
      sizeLabel: sizeRow.label,
      bagWeight: sizeRow.bagWeightLbs,
      totalWeightLbs,
      perDogDaily,
      perDogMonthly,
      combinedDaily,
      combinedMonthly,
      savingsDaily,
      savingsMonthly,
      isCheaper: combinedDaily < perDogDaily,
    };
  })();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Dog className="h-5 w-5" /> Add Another Pet
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
            Add each of your dogs into the calculator to generate a total
            feeding cost.
          </p>

          {/* Add form — only shown when editing or when weight & activity are entered in the calculator */}
          {showAddForm && (
            <div className="space-y-3 rounded-lg border border-border/60 p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  {editingId ? `Edit ${form.petName}` : "Add This Pet"}
                </p>
                {!editingId && (
                  <p className="text-xs text-muted-foreground">
                    Add the pet you just entered into the calculator.
                  </p>
                )}
              </div>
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
                    placeholder="e.g. Labrador Retriever"
                    list="dog-breed-list"
                  />
                  <datalist id="dog-breed-list">
                    {DOG_BREEDS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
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
          )}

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
                      <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {(() => {
                          const sizeRow = availableSizes.find(
                            (s) => s.label === d.size,
                          );
                          const bagWeight =
                            sizeRow?.bagWeightLbs || premiumBagWeightLbs;
                          const count = d.size.toLowerCase().includes("small")
                            ? 45
                            : d.size.toLowerCase().includes("xl")
                              ? 135
                              : 90;
                          return d.showSupplement
                            ? `${bagWeight || "—"}LB BAG & ${count}CT SUPPLEMENT`
                            : `${bagWeight || "—"}LB BAG`;
                        })()}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0"
                        onClick={() => editDog(d)}
                        title={`Edit ${d.petName}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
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
                              This will remove {d.petName} from the feeding
                              list.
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

              {/* Combined-bag optimization offer */}
              {combinedOffer && combinedOffer.isCheaper && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
                  <div className="flex items-start gap-2">
                    <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-primary">
                        Feed all {dogs.length} dogs from one{" "}
                        {combinedOffer.sizeLabel} bag
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Your dogs weigh {fmt(combinedOffer.totalWeightLbs, 0)}{" "}
                        lbs combined. A {combinedOffer.bagWeight}lb{" "}
                        {combinedOffer.sizeLabel} bag fits them all and costs
                        less per serving.
                      </p>
                      <div className="mt-2 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Individual bags
                          </span>
                          <span className="font-semibold line-through text-muted-foreground">
                            ${fmt(combinedOffer.perDogMonthly)}/mo
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            One {combinedOffer.sizeLabel} bag
                          </span>
                          <span className="font-semibold text-primary">
                            ${fmt(combinedOffer.combinedMonthly)}/mo
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between border-t border-primary/20 pt-1">
                          <span className="text-xs font-bold uppercase tracking-wider text-primary">
                            You save
                          </span>
                          <span className="font-heading text-base font-bold text-primary">
                            ${fmt(combinedOffer.savingsMonthly)}/mo
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {showAddForm && (
          <SheetFooter className="mt-4 flex-wrap gap-2">
            <Button onClick={save} className="gap-1.5">
              {editingId ? (
                <>Save Changes</>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Save & Add Another
                </>
              )}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
