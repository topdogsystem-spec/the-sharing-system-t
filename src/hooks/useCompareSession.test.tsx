// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import { CompareScopeProvider, useCompareSession } from "./useCompareSession";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

const scope = (storageKey: string) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <CompareScopeProvider storageKey={storageKey}>
        {children}
      </CompareScopeProvider>
    );
  };

describe("comparison scope", () => {
  it("keeps one contact's current brand out of another contact's calculator", () => {
    const a = renderHook(() => useCompareSession(), {
      wrapper: scope("contact-compare-a"),
    });
    const b = renderHook(() => useCompareSession(), {
      wrapper: scope("contact-compare-b"),
    });

    act(() => {
      a.result.current.setCompareBrand("Purina Pro Plan");
      a.result.current.setComparePrice("54.99");
    });

    expect(a.result.current.compareBrand).toBe("Purina Pro Plan");
    expect(a.result.current.comparePrice).toBe("54.99");
    expect(b.result.current.compareBrand).toBe("");
    expect(b.result.current.comparePrice).toBe("");
  });

  it("keeps a contact's current brand out of the member's own calculator", () => {
    const member = renderHook(() => useCompareSession());
    const contact = renderHook(() => useCompareSession(), {
      wrapper: scope("contact-compare-c"),
    });

    act(() => {
      contact.result.current.setCompareBrand("Hill's Science Diet");
    });

    expect(contact.result.current.compareBrand).toBe("Hill's Science Diet");
    expect(member.result.current.compareBrand).toBe("");
  });

  it("remembers a contact's values for the rest of the browser session", () => {
    const first = renderHook(() => useCompareSession(), {
      wrapper: scope("contact-compare-d"),
    });
    act(() => {
      first.result.current.setCompareCalories("380");
    });

    // A fresh mount (the panel reopened) reads the same scoped store back.
    const again = renderHook(() => useCompareSession(), {
      wrapper: scope("contact-compare-d"),
    });
    expect(again.result.current.compareCalories).toBe("380");
  });
});
