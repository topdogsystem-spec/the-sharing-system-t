// Reads the public `competitor_brands` reference table from the Cloud database
// (browser client, anon SELECT). Replaces the original competitor Google Sheet.
// Returns brand rows ordered by sort_order; numbers are kept as strings to
// match the original component contract.

import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CompetitorBrand = {
  id: string;
  brand: string;
  caloriesPerCup: string;
  bagWeightLbs: string;
  pricePerBag: string;
  owner: string | null;
};

export type CompetitorData = {
  data: CompetitorBrand[];
  loading: boolean;
};

export function useCompetitorData(): CompetitorData {
  const [data, setData] = useState<CompetitorBrand[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: rows, error } = await supabase
          .from("competitor_brands")
          .select(
            "id, brand, calories_per_cup, bag_weight_lbs, price_per_bag, owner, sort_order",
          )
          .order("sort_order", { ascending: true });
        if (!active) return;
        if (!error) {
          setData(
            (rows ?? []).map((r: any) => ({
              id: r.id,
              brand: r.brand,
              caloriesPerCup: String(r.calories_per_cup ?? ""),
              bagWeightLbs: String(r.bag_weight_lbs ?? ""),
              pricePerBag: String(r.price_per_bag ?? ""),
              owner: r.owner ?? null,
            })),
          );
        }
      } catch {
        // fail open — empty list
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { data, loading };
}
