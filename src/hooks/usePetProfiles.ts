// Pet profiles persisted to localStorage. Supports a shareable URL
// (?profiles=<base64(json)>) that loads profiles and cleans the URL.
// Can be moved to a Cloud table later for cross-device sync.

import { useEffect, useState, useCallback } from "react";

export type PetProfile = {
  id: string;
  parentName: string;
  email: string;
  petName: string;
  species: "Dog" | "Cat";
  breed: string;
  sex: "Male" | "Female";
  weight: string;
  age: string;
  activityLevel: string;
  currentFood: string;
  notes: string;
  size?: string;
  nutritionalSystem?: string;
  dailyCost?: number;
  dailyCups?: number;
  autoshipDays?: number;
};

const STORAGE_KEY = "petProfiles";

function loadProfiles(): PetProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PetProfile[];
  } catch {
    return [];
  }
}

function saveProfiles(profiles: PetProfile[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
}

export function usePetProfiles() {
  const [profiles, setProfiles] = useState<PetProfile[]>([]);

  useEffect(() => {
    // Load from URL first, then localStorage.
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("profiles");
    if (encoded) {
      try {
        const decoded = JSON.parse(atob(encoded)) as PetProfile[];
        if (Array.isArray(decoded)) {
          setProfiles(decoded);
          saveProfiles(decoded);
        }
      } catch {
        // ignore bad data
      }
      // Clean the URL.
      params.delete("profiles");
      const newUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", newUrl);
    } else {
      setProfiles(loadProfiles());
    }
  }, []);

  const addProfile = useCallback((profile: Omit<PetProfile, "id">) => {
    const newProfile: PetProfile = { ...profile, id: crypto.randomUUID() };
    setProfiles((prev) => {
      const next = [...prev, newProfile];
      saveProfiles(next);
      return next;
    });
    return newProfile;
  }, []);

  const updateProfile = useCallback(
    (id: string, updates: Partial<PetProfile>) => {
      setProfiles((prev) => {
        const next = prev.map((p) => (p.id === id ? { ...p, ...updates } : p));
        saveProfiles(next);
        return next;
      });
    },
    [],
  );

  const deleteProfile = useCallback((id: string) => {
    setProfiles((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveProfiles(next);
      return next;
    });
  }, []);

  return { profiles, addProfile, updateProfile, deleteProfile };
}
