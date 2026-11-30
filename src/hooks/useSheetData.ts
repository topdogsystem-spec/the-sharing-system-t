// Reads the public `food_products` reference table from the Cloud database
// (browser client, anon SELECT). Replaces the original Google Sheet fetch.
// Exposes helpers to resolve sizes, supplement containers, and product price
// for a given food-system product_group.

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type FoodProductRow = {
  id: string;
  brand: string;
  size: string | null;
  product_group: string;
  kcal_kg: number;
  kcal_cup: number;
  chews_per_container: number;
  retail_price: number;
  wholesale_price: number;
  bag_weight_lbs: number;
  bag_price: number;
  bag_price_retail: number;
  sort_order: number;
};

export type SizeOption = {
  label: string;
  price: number;
  retailPrice?: number;
  kcalCup: number;
  bagWeightLbs: number;
  bagPrice: number;
  bagPriceRetail: number;
};

export type SupplementContainer = {
  count: number;
  unitPrice: number;
  retailUnitPrice: number;
};

export type ProductPrice = {
  retailPrice: number;
  wholesalePrice: number;
};

export type SheetData = {
  data: FoodProductRow[];
  loading: boolean;
  error: string | null;
  getSizes: (group: string) => SizeOption[];
  getSupplementContainers: (group: string) => SupplementContainer[];
  getProductPrice: (group: string) => ProductPrice | null;
};

export function useSheetData(): SheetData {
  const [data, setData] = useState<FoodProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: rows, error: err } = await supabase
          .from("food_products")
          .select(
            "id, brand, size, product_group, kcal_kg, kcal_cup, chews_per_container, retail_price, wholesale_price, bag_weight_lbs, bag_price, bag_price_retail, sort_order",
          )
          .order("product_group", { ascending: true })
          .order("sort_order", { ascending: true });
        if (!active) return;
        if (err) {
          setError(err.message);
        } else {
          setData((rows ?? []) as unknown as FoodProductRow[]);
        }
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Failed to load products.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const getSizes = useCallback(
    (group: string): SizeOption[] => {
      return data
        .filter((r) => r.product_group === group && r.size)
        .map((r) => ({
          label: r.size as string,
          price: r.wholesale_price,
          retailPrice: r.retail_price,
          kcalCup: r.kcal_cup,
          bagWeightLbs: r.bag_weight_lbs,
          bagPrice: r.bag_price,
          bagPriceRetail: r.bag_price_retail,
        }));
    },
    [data],
  );

  const getSupplementContainers = useCallback(
    (group: string): SupplementContainer[] => {
      const supplementGroup = `companion_supplement_${group}`;
      return data
        .filter(
          (r) =>
            r.product_group === supplementGroup &&
            r.chews_per_container > 0 &&
            r.wholesale_price > 0,
        )
        .map((r) => ({
          count: r.chews_per_container,
          unitPrice: r.wholesale_price,
          retailUnitPrice: r.retail_price,
        }))
        .sort((a, b) => a.count - b.count);
    },
    [data],
  );

  const getProductPrice = useCallback(
    (group: string): ProductPrice | null => {
      const rows = data.filter((r) => r.product_group === group);
      if (rows.length === 0) return null;
      const lowest = rows.reduce((min, r) =>
        r.wholesale_price > 0 &&
        (min.wholesale_price === 0 || r.wholesale_price < min.wholesale_price)
          ? r
          : min,
      );
      return {
        retailPrice: lowest.retail_price,
        wholesalePrice: lowest.wholesale_price,
      };
    },
    [data],
  );

  return {
    data,
    loading,
    error,
    getSizes,
    getSupplementContainers,
    getProductPrice,
  };
}
