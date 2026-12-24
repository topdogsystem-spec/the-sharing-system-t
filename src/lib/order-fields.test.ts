import { describe, expect, it } from "vitest";

import {
  daysBetween,
  isBeyondToday,
  laterOrderDate,
  orderCadence,
  sanitizeClientId,
} from "./order-fields";

describe("sanitizeClientId", () => {
  it("keeps a full eight-digit id", () => {
    expect(sanitizeClientId("10038888")).toBe("10038888");
  });

  it("drops anything past the eighth digit", () => {
    expect(sanitizeClientId("100388889")).toBe("10038888");
  });

  it("removes letters, spaces and dashes", () => {
    expect(sanitizeClientId("12-34 56ab")).toBe("123456");
  });
});

describe("isBeyondToday", () => {
  it("allows today", () => {
    expect(isBeyondToday("2026-12-24", "2026-12-24")).toBe(false);
  });

  it("allows a past date", () => {
    expect(isBeyondToday("2026-12-01", "2026-12-24")).toBe(false);
  });

  it("rejects a date two days out", () => {
    expect(isBeyondToday("2026-12-26", "2026-12-24")).toBe(true);
  });
});

describe("orderCadence", () => {
  it("averages the gaps between orders and projects the next one", () => {
    // Jan 1 → Mar 1 is 59 days across 4 gaps (5 orders) = 14.75 → 15 days.
    expect(
      orderCadence({
        firstOrderDate: "2026-01-01",
        lastOrderDate: "2026-03-01",
        totalOrders: 5,
      }),
    ).toEqual({ averageDays: 15, nextOrderDate: "2026-03-16" });
  });

  it("needs at least two orders to measure a gap", () => {
    expect(
      orderCadence({
        firstOrderDate: "2026-01-01",
        lastOrderDate: "2026-01-01",
        totalOrders: 1,
      }),
    ).toBeNull();
  });

  it("returns nothing until all three numbers are in", () => {
    expect(
      orderCadence({
        firstOrderDate: "2026-01-01",
        lastOrderDate: null,
        totalOrders: 5,
      }),
    ).toBeNull();
  });

  it("ignores a last order that predates the first", () => {
    expect(
      orderCadence({
        firstOrderDate: "2026-03-01",
        lastOrderDate: "2026-01-01",
        totalOrders: 3,
      }),
    ).toBeNull();
  });
});

describe("daysBetween", () => {
  it("counts forward and backward", () => {
    expect(daysBetween("2026-03-01", "2026-03-16")).toBe(15);
    expect(daysBetween("2026-03-16", "2026-03-01")).toBe(-15);
  });
});

describe("laterOrderDate", () => {
  it("moves forward to a newer order", () => {
    expect(laterOrderDate("2026-01-01", "2026-06-01")).toBe("2026-06-01");
  });

  it("keeps the later date when the new order is older", () => {
    expect(laterOrderDate("2026-06-01", "2026-01-01")).toBe("2026-06-01");
  });

  it("takes the order date when none was recorded yet", () => {
    expect(laterOrderDate(null, "2026-06-01")).toBe("2026-06-01");
    expect(laterOrderDate("", "2026-06-01")).toBe("2026-06-01");
  });

  it("keeps the recorded date when the candidate is blank", () => {
    expect(laterOrderDate("2026-06-01", null)).toBe("2026-06-01");
  });
});
