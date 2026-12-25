import { describe, expect, it } from "vitest";
import { recommendedBagSize, resolveBagSize } from "./bag-size-selection";
import type { SizeOption } from "./calculator-math";

const size = (label: string): SizeOption => ({
  label,
  price: 0,
  kcalCup: 458,
  bagWeightLbs: 8,
  bagPrice: 26.25,
});

const ALL_SIZES = [size("Small"), size("Large"), size("XL")];
const NO_XL = [size("Small"), size("Large")];

function decide(
  over: Partial<Parameters<typeof resolveBagSize>[0]> = {},
): ReturnType<typeof resolveBagSize> {
  return resolveBagSize({
    weight: "",
    activityLevel: "",
    availableSizes: ALL_SIZES,
    currentSize: "",
    userPicked: false,
    ...over,
  });
}

describe("resolveBagSize", () => {
  it("opens with no size selected", () => {
    expect(decide()).toEqual({
      size: "",
      recommended: null,
      autoSelected: false,
    });
  });

  it("waits for the activity level before suggesting a size", () => {
    expect(decide({ weight: "10" }).size).toBe("");
    expect(decide({ weight: "10", activityLevel: "typical" }).size).toBe(
      "Small",
    );
  });

  it("selects the size the weight points to", () => {
    const decision = decide({ weight: "20", activityLevel: "typical" });
    expect(decision.size).toBe("Large");
    expect(decision.autoSelected).toBe(true);
  });

  it("selects XL for a 45 lb or heavier dog when XL is offered", () => {
    expect(decide({ weight: "60", activityLevel: "typical" }).size).toBe("XL");
  });

  it("falls back to Large when the system has no XL bag", () => {
    expect(
      decide({
        weight: "60",
        activityLevel: "typical",
        availableSizes: NO_XL,
      }).size,
    ).toBe("Large");
  });

  it("keeps a size the member picked and suggests the right one instead", () => {
    const decision = decide({
      weight: "10",
      activityLevel: "typical",
      currentSize: "Large",
      userPicked: true,
    });
    expect(decision.size).toBe("Large");
    expect(decision.recommended).toBe("Small");
    expect(decision.autoSelected).toBe(false);
  });

  it("keeps the member's pick when they have not entered a weight yet", () => {
    const decision = decide({ currentSize: "Large", userPicked: true });
    expect(decision.size).toBe("Large");
    expect(decision.recommended).toBeNull();
  });

  it("follows a weight change while the member has not picked", () => {
    expect(decide({ weight: "10", activityLevel: "typical" }).size).toBe(
      "Small",
    );
    expect(
      decide({
        weight: "60",
        activityLevel: "typical",
        currentSize: "Small",
      }).size,
    ).toBe("XL");
  });

  it("clears the auto-selected size when the weight is cleared", () => {
    expect(
      decide({
        weight: "",
        activityLevel: "typical",
        currentSize: "Small",
      }).size,
    ).toBe("");
  });

  it("suggests nothing when the system has no matching bag", () => {
    expect(recommendedBagSize("20", "typical", [size("Small")])).toBeNull();
  });
});
