import { describe, expect, it } from "vitest";

import {
  daysBetween,
  earlierOrderDate,
  incrementOrderCount,
  isBeyondToday,
  isOrderDueSoon,
  laterOrderDate,
  orderCadence,
  sanitizeClientId,
  upcomingOrder,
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

describe("earlierOrderDate", () => {
  it("moves back to an older order", () => {
    expect(earlierOrderDate("2026-06-01", "2026-01-01")).toBe("2026-01-01");
  });

  it("keeps the earlier date when the new order is newer", () => {
    expect(earlierOrderDate("2026-01-01", "2026-06-01")).toBe("2026-01-01");
  });

  it("takes the order date when none was recorded yet", () => {
    expect(earlierOrderDate(null, "2026-06-01")).toBe("2026-06-01");
    expect(earlierOrderDate("", "2026-06-01")).toBe("2026-06-01");
  });
});

describe("incrementOrderCount", () => {
  it("adds one to the recorded count", () => {
    expect(incrementOrderCount("4")).toBe("5");
  });

  it("makes a blank field read 1", () => {
    expect(incrementOrderCount("")).toBe("1");
    expect(incrementOrderCount(null)).toBe("1");
  });

  it("ignores junk in the field", () => {
    expect(incrementOrderCount("abc")).toBe("1");
  });
});

describe("upcomingOrder", () => {
  // 5 orders from Jan 1 to Mar 1 = 15-day average, so the next one lands on
  // Mar 16.
  const base = {
    firstOrderDate: "2026-01-01",
    lastOrderDate: "2026-03-01",
    totalOrders: 5,
  };

  it("projects the next order and counts the days to it", () => {
    expect(upcomingOrder({ ...base, todayIso: "2026-03-10" })).toEqual({
      nextOrderDate: "2026-03-16",
      daysAway: 6,
    });
  });

  it("goes negative once the projection has passed", () => {
    expect(upcomingOrder({ ...base, todayIso: "2026-03-20" })).toEqual({
      nextOrderDate: "2026-03-16",
      daysAway: -4,
    });
  });

  it("returns nothing until all three numbers are in", () => {
    expect(
      upcomingOrder({
        firstOrderDate: "2026-01-01",
        lastOrderDate: null,
        totalOrders: 5,
        todayIso: "2026-03-10",
      }),
    ).toBeNull();
  });

  it("flags an order a week away or closer, including an overdue one", () => {
    expect(isOrderDueSoon({ nextOrderDate: "2026-03-16", daysAway: 7 })).toBe(
      true,
    );
    expect(isOrderDueSoon({ nextOrderDate: "2026-03-16", daysAway: 0 })).toBe(
      true,
    );
    expect(isOrderDueSoon({ nextOrderDate: "2026-03-16", daysAway: -3 })).toBe(
      true,
    );
  });

  it("leaves an order further out unflagged", () => {
    expect(isOrderDueSoon({ nextOrderDate: "2026-03-16", daysAway: 8 })).toBe(
      false,
    );
    expect(isOrderDueSoon(null)).toBe(false);
  });
});
