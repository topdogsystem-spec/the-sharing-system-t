// The calculator tiles that replace the engagement tiles while a contact's
// Calc Stats tab is open.
//
// Everything shown here comes from the plan on file for the contact — the pets
// the member entered for them, or the ones the prospect saved inside a shared
// calculator — priced with the same math the calculator itself uses.

import { useMemo } from "react";
import { DollarSign, Dog, Printer, Scale, Utensils } from "lucide-react";

import { useSheetData } from "@/hooks/useSheetData";
import { contactCalcStats } from "@/lib/contact-calc-stats";
import type { ContactWithStats } from "@/lib/contact-types";

const money = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function Tile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card px-3 py-2.5">
      <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-wide">
          {label}
        </span>
      </div>
      <div className="text-lg font-bold tabular-nums leading-none">{value}</div>
    </div>
  );
}

export function ContactCalcStatsTiles({
  contact,
}: {
  contact: ContactWithStats;
}) {
  const sheet = useSheetData();
  const plan = contact.calculator?.plan ?? null;
  const printed = Boolean(contact.planPrintedAt);

  // Keyed on the sheet's rows rather than the hook object, which is rebuilt on
  // every render.
  const stats = useMemo(
    () => contactCalcStats(plan, sheet, printed),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, sheet.data, printed],
  );

  const hasPets = stats.savedPets > 0;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      <Tile
        icon={<Utensils className="h-3.5 w-3.5" />}
        label="LA Food"
        value={
          stats.foods.length > 0 ? (
            <span className="text-sm font-bold leading-tight">
              {stats.foods.join(" · ")}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )
        }
      />
      <Tile
        icon={<Dog className="h-3.5 w-3.5" />}
        label="Saved Pets"
        value={stats.savedPets}
      />
      <Tile
        icon={<DollarSign className="h-3.5 w-3.5" />}
        label="Food Cost"
        value={
          hasPets && stats.dailyCost > 0 ? (
            <span className="flex flex-col gap-0.5">
              <span>
                ${money(stats.dailyCost)}
                <span className="text-[11px] font-semibold text-muted-foreground">
                  /day
                </span>
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                ${money(stats.monthlyCost)}/mo
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )
        }
      />
      <Tile
        icon={<Scale className="h-3.5 w-3.5" />}
        label="Brand Compare"
        value={
          stats.brand || stats.brandDailyCost !== null ? (
            <span className="flex flex-col gap-0.5">
              {stats.brand && (
                <span className="text-sm font-bold leading-tight">
                  {stats.brand}
                </span>
              )}
              {/* What that brand costs them, priced on the same pets — the
                  daily figure first, then the month. */}
              {stats.brandDailyCost !== null && (
                <>
                  <span>
                    ${money(stats.brandDailyCost)}
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      /day
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    ${money(stats.brandMonthlyCost ?? 0)}/mo
                  </span>
                </>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )
        }
      />
      <Tile
        icon={<Printer className="h-3.5 w-3.5" />}
        label="Print Plan"
        value={stats.printed ? "Yes" : "No"}
      />
    </div>
  );
}
