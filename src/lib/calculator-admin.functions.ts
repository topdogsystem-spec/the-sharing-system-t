// Admin CRUD server functions for the calculator reference tables.
// Public reads happen through the anon SELECT policies + browser client;
// these functions are the only write path and require an authenticated admin.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type FoodProduct = {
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
  system_price: number;
  sort_order: number;
};

export type CompetitorBrand = {
  id: string;
  brand: string;
  calories_per_cup: number;
  bag_weight_lbs: number;
  price_per_bag: number;
  owner: string | null;
  sort_order: number;
};

async function requireAdmin(context: { userId: string }) {
  const { supabaseAdmin } =
    await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin;
  const { data: isAdmin } = await admin.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  const { data: isSuperAdmin } = await admin.rpc("has_role", {
    _user_id: context.userId,
    _role: "super_admin",
  });
  if (!isAdmin && !isSuperAdmin)
    throw new Error("Forbidden: admin access required");
  return admin;
}

const foodSchema = z.object({
  brand: z.string().trim().min(1).max(200),
  size: z.string().max(50).nullable(),
  product_group: z.string().trim().min(1).max(120),
  kcal_kg: z.number().min(0),
  kcal_cup: z.number().min(0),
  chews_per_container: z.number().int().min(0),
  retail_price: z.number().min(0),
  wholesale_price: z.number().min(0),
  bag_weight_lbs: z.number().min(0),
  bag_price: z.number().min(0),
  bag_price_retail: z.number().min(0),
  system_price: z.number().min(0),
  sort_order: z.number().int().min(0),
});

const competitorSchema = z.object({
  brand: z.string().trim().min(1).max(200),
  calories_per_cup: z.number().min(0),
  bag_weight_lbs: z.number().min(0),
  price_per_bag: z.number().min(0),
  owner: z.string().max(200).nullable(),
  sort_order: z.number().int().min(0),
});

// ---- Food products ----
export const listFoodProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await requireAdmin(context);
    const { data, error } = await admin
      .from("food_products")
      .select(
        "id, brand, size, product_group, kcal_kg, kcal_cup, chews_per_container, retail_price, wholesale_price, bag_weight_lbs, bag_price, bag_price_retail, system_price, sort_order",
      )
      .order("product_group", { ascending: true })
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as FoodProduct[];
  });

export const saveFoodProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({ id: z.string().uuid().optional() })
      .merge(foodSchema)
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const { id, ...fields } = data;
    if (id) {
      const { error } = await admin
        .from("food_products")
        .update(fields)
        .eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await admin.from("food_products").insert(fields);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const deleteFoodProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const { error } = await admin
      .from("food_products")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Competitor brands ----
export const listCompetitorBrands = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await requireAdmin(context);
    const { data, error } = await admin
      .from("competitor_brands")
      .select(
        "id, brand, calories_per_cup, bag_weight_lbs, price_per_bag, owner, sort_order",
      )
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as CompetitorBrand[];
  });

export const saveCompetitorBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({ id: z.string().uuid().optional() })
      .merge(competitorSchema)
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const { id, ...fields } = data;
    if (id) {
      const { error } = await admin
        .from("competitor_brands")
        .update(fields)
        .eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await admin.from("competitor_brands").insert(fields);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const deleteCompetitorBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const admin = await requireAdmin(context);
    const { error } = await admin
      .from("competitor_brands")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
