// Multi-dog feeding list persisted to localStorage. Each entry stores the
// manual pet fields (name, breed, age, sex) plus a snapshot of the calculator
// inputs at save time (weight, activityLevel, size, systemGroup, productId)
// and the computed daily feeding cost. Each dog can be on a different
// nutritional system — the hook resolves that dog's sizes, supplement
// containers, kcal/cup, and bag price from the sheet data.
//
// Per the chosen design: each dog keeps its OWN manual size selection
// (captured at save), so individual costs use each dog's own size. The
// combined total is the sum of individual costs — no shared-bag upgrade.
//
// The list is shared by several components (the calculator's inline add
// panel, the Entered Pets slide-out, the saved-pet cards). Every mutation
// broadcasts a window event so all mounted instances reload from storage and
// stay in sync — otherwise a pet added in one place would not appear in
// another until a full page reload.
//
// A subtree can claim its own list with `FeedingListScopeProvider` (the
// contact manager does, so a prospect's pets never mix with the member's own
// saved pets). The scope swaps both the storage key and the broadcast event,
// so a scoped list never touches the member's list or their plan code.

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import {
  calculateDailyCost,
  type SizeOption,
  type SupplementContainer,
} from "@/lib/calculator-math";
import {
  getSystemByGroup,
  normalizeSystemGroup,
} from "@/lib/nutritional-systems";

export type FeedingDog = {
  id: string;
  petName: string;
  breed: string;
  age: string;
  sex: "Male" | "Female";
  // Calculator snapshot captured at save time.
  weight: string;
  activityLevel: string;
  size: string;
  // Which nutritional system this dog is on. Each dog can be on a different
  // system — the owner picks one food for one dog and another for another.
  systemGroup: string;
  productId?: number;
  // Whether the supplement was included when this dog was saved. The
  // recomputed cost reflects this: food + supplement when true, food only
  // when false (supplement can never be selected by itself).
  showSupplement: boolean;
};

export type FeedingDogWithCost = FeedingDog & {
  dailyCost: number;
  monthlyCost: number;
  autoshipDays: number;
  /** Cups of this dog's food per day (daily calories ÷ kcal per cup). */
  dailyCups: number;
};

const STORAGE_KEY = "feedingDogs";
const LIST_EVENT = "feeding-list-changed";

/** Where a subtree's own feeding list lives. */
export type FeedingListScope = { storageKey: string; eventName: string };

const FeedingScopeContext = createContext<FeedingListScope | null>(null);

/**
 * Gives the subtree its own feeding list — its own storage key and its own
 * change event — so pets saved there never appear in the member's calculator.
 */
export function FeedingListScopeProvider({
  storageKey,
  children,
}: {
  storageKey: string;
  children: ReactNode;
}) {
  const value = useMemo<FeedingListScope>(
    () => ({ storageKey, eventName: `${storageKey}:changed` }),
    [storageKey],
  );
  return (
    <FeedingScopeContext.Provider value={value}>
      {children}
    </FeedingScopeContext.Provider>
  );
}

function loadDogs(storageKey: string): FeedingDog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedingDog[]) : [];
  } catch {
    return [];
  }
}

function saveDogs(storageKey: string, dogs: FeedingDog[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(storageKey, JSON.stringify(dogs));
}

export type UseFeedingListArgs = {
  // A function that resolves sheet data for a given product_group. Passed
  // from the page so the hook can look up per-dog system data without needing
  // the sheet hook itself.
  resolveSizes: (group: string) => SizeOption[];
  resolveSupplements: (group: string) => SupplementContainer[];
  resolveSystemPrice: (group: string) => number;
};

export function useFeedingList(args?: Partial<UseFeedingListArgs>) {
  const resolveSizes = args?.resolveSizes;
  const resolveSupplements = args?.resolveSupplements;
  const resolveSystemPrice = args?.resolveSystemPrice;
  const scope = useContext(FeedingScopeContext);
  const storageKey = scope?.storageKey ?? STORAGE_KEY;
  const listEvent = scope?.eventName ?? LIST_EVENT;
  const [dogs, setDogs] = useState<FeedingDog[]>([]);
  // Mirrors `dogs` synchronously so mutations can build the next list without
  // waiting for a re-render.
  const dogsRef = useRef<FeedingDog[]>([]);

  const commit = useCallback(
    (next: FeedingDog[]) => {
      dogsRef.current = next;
      setDogs(next);
      saveDogs(storageKey, next);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(listEvent));
      }
    },
    [storageKey, listEvent],
  );

  useEffect(() => {
    const initial = loadDogs(storageKey);
    dogsRef.current = initial;
    setDogs(initial);

    const reload = () => {
      const next = loadDogs(storageKey);
      dogsRef.current = next;
      setDogs(next);
    };
    window.addEventListener(listEvent, reload);
    // Keep other tabs in sync too.
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(listEvent, reload);
      window.removeEventListener("storage", reload);
    };
  }, [storageKey, listEvent]);

  const addDog = useCallback(
    (dog: Omit<FeedingDog, "id">) => {
      const newDog: FeedingDog = { ...dog, id: crypto.randomUUID() };
      commit([...dogsRef.current, newDog]);
      return newDog;
    },
    [commit],
  );

  const updateDog = useCallback(
    (id: string, dog: Omit<FeedingDog, "id">) => {
      commit(dogsRef.current.map((d) => (d.id === id ? { ...dog, id } : d)));
    },
    [commit],
  );

  const deleteDog = useCallback(
    (id: string) => {
      commit(dogsRef.current.filter((d) => d.id !== id));
    },
    [commit],
  );

  const clearAll = useCallback(() => {
    commit([]);
  }, [commit]);

  // Swap the whole list in one commit — used when a saved plan is restored, so
  // every mounted instance reloads the restored pets at once.
  const replaceAll = useCallback(
    (next: FeedingDog[]) => {
      commit(next);
    },
    [commit],
  );

  // Recompute each dog's cost from its stored inputs + its own system's data.
  const dogsWithCost = useMemo<FeedingDogWithCost[]>(() => {
    return dogs.map((d) => {
      const normalizedGroup = normalizeSystemGroup(d.systemGroup);
      const sys = getSystemByGroup(normalizedGroup);
      const sizes = resolveSizes ? resolveSizes(normalizedGroup) : [];
      const supplements = resolveSupplements
        ? resolveSupplements(normalizedGroup)
        : [];
      const systemPrice = resolveSystemPrice
        ? resolveSystemPrice(normalizedGroup)
        : 0;

      const sizeRow = sizes.find((s) => s.label === d.size);
      const kcalCup = sizeRow?.kcalCup || sys?.kcalCup || 458;
      const bagWeight = sizeRow?.bagWeightLbs || sys?.bagWeightLbs || 8;
      const bagPrice = sizeRow?.bagPrice || sys?.bagPrice || 26.25;
      const res = calculateDailyCost(
        d.weight,
        d.activityLevel,
        kcalCup,
        bagWeight,
        bagPrice,
        systemPrice,
        d.size,
        supplements,
        d.productId ?? sys?.productId,
      );
      // Reflect this dog's saved supplement toggle: food + supplement when
      // true, food only when false (supplement can never stand alone).
      const dailyCost = res
        ? d.showSupplement
          ? res.dailyCost
          : res.foodDailyCost
        : 0;
      // Autoship frequency = how many days one bag lasts this dog (rounded).
      const autoshipDays = res
        ? Math.max(1, Math.round(res.daysBagWillLast))
        : 0;
      // Cups per day = daily calories ÷ the kcal/cup of this dog's food.
      const dailyCups = res && kcalCup > 0 ? res.dailyCalories / kcalCup : 0;
      return {
        ...d,
        dailyCost,
        monthlyCost: dailyCost * 30,
        autoshipDays,
        dailyCups,
      };
    });
  }, [dogs, resolveSizes, resolveSupplements, resolveSystemPrice]);

  const totalDaily = useMemo(
    () => dogsWithCost.reduce((sum, d) => sum + d.dailyCost, 0),
    [dogsWithCost],
  );
  const totalMonthly = useMemo(
    () => dogsWithCost.reduce((sum, d) => sum + d.monthlyCost, 0),
    [dogsWithCost],
  );

  return {
    dogs: dogsWithCost,
    addDog,
    updateDog,
    deleteDog,
    clearAll,
    replaceAll,
    totalDaily,
    totalMonthly,
  };
}
