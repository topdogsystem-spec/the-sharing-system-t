// Server-only helpers for the calculator "restore code" feature.
//
// A plan is saved and read through two security-definer database functions
// (save_calculator_plan / restore_calculator_plan) that are the only things
// granted to the anon role. The table itself has no policies, so the short
// code is the sole credential: nothing can be listed or guessed in bulk.
//
// These calls use the publishable (anon) server client, never the admin
// client — a public page must not read through RLS-bypassing credentials.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  calculatorPlanSchema,
  type CalculatorPlan,
} from "./calculator-plan-schema";

function createPublicClient(): SupabaseClient | null {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;

  // Handles both legacy JWT keys and the new opaque sb_publishable_* keys: the
  // key always goes in the `apikey` header, and a self-referential
  // Authorization bearer is stripped so PostgREST doesn't choke on a non-JWT
  // key. No session is persisted — this runtime is shared across requests.
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          init?.headers ? (init.headers as HeadersInit) : undefined,
        );
        if (headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** Stores a plan and returns its new restore code. */
export async function saveCalculatorPlanRow(
  plan: CalculatorPlan,
): Promise<string> {
  const supabase = createPublicClient();
  if (!supabase) {
    throw new Error("Saving plans is unavailable right now.");
  }

  const { data, error } = await supabase.rpc("save_calculator_plan", {
    _payload: plan,
  });
  if (error) {
    console.error("save_calculator_plan failed", error.message);
    throw new Error("Could not save the plan.");
  }
  if (typeof data !== "string" || data.length === 0) {
    throw new Error("Could not save the plan.");
  }
  return data;
}

/** Looks a plan up by its restore code. Returns null for unknown/expired codes. */
export async function restoreCalculatorPlanRow(
  code: string,
): Promise<CalculatorPlan | null> {
  const supabase = createPublicClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("restore_calculator_plan", {
    _code: code,
  });
  if (error) {
    console.error("restore_calculator_plan failed", error.message);
    return null;
  }
  if (!data) return null;

  // Never hand unvalidated JSON back to the client.
  const parsed = calculatorPlanSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
