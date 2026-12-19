import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * The member's saved default library category, stored on their profile row so
 * it follows them across devices and browsers. `null` means no default — the
 * library then opens on its normal first category.
 */
export const useDefaultLibraryCategory = () => {
  const [savedDefault, setSavedDefault] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setLoaded(true);
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("default_library_category")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      if (!error && data) {
        setSavedDefault(data.default_library_category ?? null);
      }
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  /** Save (or clear, with `null`) the member's default category. */
  const saveDefault = useCallback(
    async (category: string | null) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return false;

      const previous = savedDefault;
      setSavedDefault(category);
      const { error } = await supabase
        .from("profiles")
        .update({ default_library_category: category })
        .eq("id", user.id);
      if (error) {
        setSavedDefault(previous);
        return false;
      }
      return true;
    },
    [savedDefault],
  );

  return { savedDefault, loaded, saveDefault };
};
