// Inline "add a pet" panel that expands inside the calculator card.
// The calculator already holds the pet's name, weight, activity level and bag
// size, so this panel only collects the remaining details (breed, age, sex)
// and saves the pet straight into the feeding list — no slide-out needed.
// Saving collapses the panel and clears the calculator so the next pet can be
// entered right away.
//
// Every field is mandatory. Labels carry an asterisk, and after a save attempt
// with something missing the empty fields are outlined and listed in red.

import { X } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { DOG_BREEDS } from "@/lib/dog-breeds";
import { PLAN_PET_FIELD_LABELS, type PlanPetField } from "@/lib/plan-pet";

const labelClass =
  "mb-1 block text-[10px] font-bold uppercase tracking-wider text-white/60";

const fieldClass = (invalid: boolean) =>
  `h-10 w-full min-w-0 rounded-xl border bg-black/25 px-3 text-xs sm:text-sm font-semibold text-white placeholder:text-white/50 focus:border-[#e86c1c] focus:outline-hidden ${
    invalid ? "border-red-400/80" : "border-white/15"
  }`;

const requiredMark = <span className="text-[#e86c1c]">*</span>;

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

export type CalculatorAddPetPanelProps = {
  petName: string;
  onPetNameChange: (v: string) => void;
  breed: string;
  onBreedChange: (v: string) => void;
  age: string;
  onAgeChange: (v: string) => void;
  /** Empty until the member picks one — sex has no default. */
  sex: "" | "Male" | "Female";
  onSexChange: (v: "Male" | "Female") => void;
  weight: string;
  activityLabel: string;
  sizeLabel: string;
  /** Whether this pet's saved cost includes the supplement. */
  includeSupplement: boolean;
  // Live preview figures — the same data the View Saved Pets slide-out shows
  // for a saved pet, so the member sees exactly what will be stored.
  dailyCost: number;
  monthlyCost: number;
  /** Short system name, e.g. "All Stage Food". */
  systemName: string;
  /** Bag + supplement description, e.g. "20LB BAG & 90CT SUPPLEMENT". */
  bagDescription: string;
  dailyCups: number;
  autoshipDays: number;
  /** Fields still empty after a save attempt — outlined and listed in red. */
  missingFields?: PlanPetField[];
  onSave: () => void;
  onCancel: () => void;
};

export function CalculatorAddPetPanel({
  petName,
  onPetNameChange,
  breed,
  onBreedChange,
  age,
  onAgeChange,
  sex,
  onSexChange,
  weight,
  activityLabel,
  sizeLabel,
  includeSupplement,
  dailyCost,
  monthlyCost,
  systemName,
  bagDescription,
  dailyCups,
  autoshipDays,
  missingFields = [],
  onSave,
  onCancel,
}: CalculatorAddPetPanelProps) {
  const isMissing = (field: PlanPetField) => missingFields.includes(field);

  return (
    <div className="rounded-2xl border border-white/15 bg-black/20 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#e86c1c] sm:text-xs">
          Save and add as many pets as you have using the calculator
        </p>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close add pet form"
          className="-mt-1 shrink-0 rounded-full p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mobile: Name + Breed on row 1, Age + Sex on row 2.
          Desktop: all four fields inline on one row. */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="min-w-0">
          <label className={labelClass} htmlFor="add-pet-name">
            Pet&rsquo;s Name {requiredMark}
          </label>
          <input
            id="add-pet-name"
            type="text"
            value={petName}
            onChange={(e) => onPetNameChange(e.target.value)}
            placeholder="e.g. Buddy"
            aria-required="true"
            aria-invalid={isMissing("petName")}
            className={fieldClass(isMissing("petName"))}
          />
        </div>

        <div className="min-w-0">
          <label className={labelClass} htmlFor="add-pet-breed">
            Breed {requiredMark}
          </label>
          <input
            id="add-pet-breed"
            type="text"
            value={breed}
            onChange={(e) => onBreedChange(e.target.value)}
            placeholder="e.g. Labrador"
            list="add-pet-breed-list"
            aria-required="true"
            aria-invalid={isMissing("breed")}
            className={fieldClass(isMissing("breed"))}
          />
          <datalist id="add-pet-breed-list">
            {DOG_BREEDS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </div>

        <div className="min-w-0">
          <label className={labelClass} htmlFor="add-pet-age">
            Age (years) {requiredMark}
          </label>
          <input
            id="add-pet-age"
            type="text"
            inputMode="decimal"
            value={age}
            onChange={(e) => onAgeChange(e.target.value)}
            placeholder="e.g. 3"
            aria-required="true"
            aria-invalid={isMissing("age")}
            className={fieldClass(isMissing("age"))}
          />
        </div>

        <div className="min-w-0">
          <span
            className={`${labelClass} ${isMissing("sex") ? "text-red-300" : ""}`}
          >
            Sex {requiredMark}
          </span>
          <RadioGroup
            value={sex}
            onValueChange={(v) => onSexChange(v as "Male" | "Female")}
            aria-label="Sex"
            aria-required="true"
            className="flex h-10 items-center gap-3"
          >
            <div className="flex items-center gap-1.5">
              <RadioGroupItem
                value="Male"
                id="add-pet-sex-m"
                className="border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c]"
              />
              <label
                htmlFor="add-pet-sex-m"
                className="text-xs font-semibold text-white sm:text-sm"
              >
                Male
              </label>
            </div>
            <div className="flex items-center gap-1.5">
              <RadioGroupItem
                value="Female"
                id="add-pet-sex-f"
                className="border-white/60 text-white data-[state=checked]:border-[#e86c1c] data-[state=checked]:bg-[#e86c1c]"
              />
              <label
                htmlFor="add-pet-sex-f"
                className="text-xs font-semibold text-white sm:text-sm"
              >
                Female
              </label>
            </div>
          </RadioGroup>
        </div>
      </div>

      {/* Live preview — mirrors the saved-pet card in the View Saved Pets
          slide-out so the member sees everything that will be stored. */}
      <div className="mt-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
          This pet will be saved as
        </p>
        <p className="mt-1 text-xs font-semibold text-white sm:text-sm">
          {breed.trim() || "—"} · {age.trim() ? `${age.trim()} yrs` : "—"} ·{" "}
          {sex || "—"}
        </p>
        <p className="mt-1 text-sm font-bold text-[#e86c1c] sm:text-base">
          ${fmt(dailyCost)}/day · ${fmt(monthlyCost)}/mo
        </p>
        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
          {systemName || "—"} · {bagDescription}
        </p>
        {dailyCups > 0 && (
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
            Cups Per Day: {fmt(dailyCups)}
          </p>
        )}
        {autoshipDays > 0 && (
          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
            Autoship every {autoshipDays} days
          </p>
        )}
        <p className="mt-1.5 text-[11px] text-white/70">
          Using calculator: {weight ? `${weight} lbs` : "—"} ·{" "}
          {activityLabel || "—"} · {sizeLabel || "—"} size ·{" "}
          {includeSupplement ? "Food + Supplement" : "Food only"}
        </p>
      </div>

      {missingFields.length > 0 && (
        <p className="mt-2 text-[11px] font-semibold text-red-300">
          Required:{" "}
          {missingFields
            .map((field) => PLAN_PET_FIELD_LABELS[field])
            .join(", ")}
        </p>
      )}

      {/* Buttons stay inline on every breakpoint, sized to their label so they
          match the "Save This Pet" action above instead of filling the row. */}
      <div className="mt-3 flex flex-row flex-wrap gap-2">
        <button
          type="button"
          onClick={onSave}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#e86c1c] px-5 py-2.5 text-[11px] font-bold text-white shadow-sm transition-all hover:opacity-95 active:scale-95 sm:text-xs"
        >
          Save Pet &amp; Data
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-[11px] font-bold text-white shadow-sm transition-all hover:bg-white/20 active:scale-95 sm:text-xs"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
