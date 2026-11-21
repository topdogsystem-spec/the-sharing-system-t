// Client hook for super-admin user impersonation ("switch to user").
//
// The super admin's own session is saved to localStorage before swapping in
// the target user's session, so "switch back" can restore it exactly. The
// hook also exposes the current impersonation state (target email) so a
// global banner can show "You are viewing as X" with a one-click restore.
//
// Only the super_admin's browser ever holds a stashed session; ordinary
// members never see the controls that trigger this.

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

const STASH_KEY = "tss_impersonation_stash";
const ACTIVE_KEY = "tss_impersonation_active";
const EVENT = "tss-impersonation-change";

export type ImpersonationState = {
  active: boolean;
  targetEmail: string | null;
};

function readActive(): ImpersonationState {
  if (typeof window === "undefined")
    return { active: false, targetEmail: null };
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return { active: false, targetEmail: null };
    const parsed = JSON.parse(raw) as { email?: string };
    return { active: true, targetEmail: parsed.email ?? null };
  } catch {
    return { active: false, targetEmail: null };
  }
}

export const useImpersonation = () => {
  const [state, setState] = useState<ImpersonationState>(() => readActive());

  useEffect(() => {
    const handler = () => setState(readActive());
    window.addEventListener(EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const impersonate = useCallback(
    async (tokens: {
      access_token: string;
      refresh_token: string;
      target_email: string;
    }) => {
      if (typeof window === "undefined") return;
      // Stash the admin's current session so we can restore it later.
      const { data: current } = await supabase.auth.getSession();
      if (current.session) {
        localStorage.setItem(
          STASH_KEY,
          JSON.stringify({
            access_token: current.session.access_token,
            refresh_token: current.session.refresh_token,
            expires_at: current.session.expires_at ?? 0,
          }),
        );
      }
      // Swap in the target user's session.
      const { error } = await supabase.auth.setSession({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      });
      if (error) throw error;
      localStorage.setItem(
        ACTIVE_KEY,
        JSON.stringify({ email: tokens.target_email }),
      );
      window.dispatchEvent(new Event(EVENT));
    },
    [],
  );

  const switchBack = useCallback(async () => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STASH_KEY);
    if (!raw) {
      // Nothing stashed — just clear the active flag.
      localStorage.removeItem(ACTIVE_KEY);
      window.dispatchEvent(new Event(EVENT));
      return;
    }
    const stash = JSON.parse(raw) as {
      access_token: string;
      refresh_token: string;
      expires_at?: number;
    };
    localStorage.removeItem(STASH_KEY);
    localStorage.removeItem(ACTIVE_KEY);
    const { error } = await supabase.auth.setSession({
      access_token: stash.access_token,
      refresh_token: stash.refresh_token,
    });
    window.dispatchEvent(new Event(EVENT));
    if (error) throw error;
  }, []);

  return { ...state, impersonate, switchBack };
};
