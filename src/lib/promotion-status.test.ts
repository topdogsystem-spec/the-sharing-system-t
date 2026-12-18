import { describe, expect, it } from "vitest";
import { computePromotionStatus } from "./promotion-status";

const NOW = new Date("2026-12-18T12:00:00Z");

const grant = (expiresAt: string, purgeAt: string | null = null) => ({
  expires_at: expiresAt,
  purge_at: purgeAt,
  purged_at: null,
});

describe("computePromotionStatus", () => {
  it("never shows the promotion for an active paying subscriber", () => {
    const status = computePromotionStatus({
      windowActive: false,
      grant: grant("2026-12-18T00:38:26Z", "2026-12-21T00:38:26Z"),
      hasActiveSubscription: true,
      now: NOW,
    });
    expect(status.claimed).toBe(false);
    expect(status.graceActive).toBe(false);
    expect(status.daysLeft).toBeNull();
  });

  it("never shows the promotion for a subscriber whose grant is still running", () => {
    const status = computePromotionStatus({
      windowActive: false,
      grant: grant("2027-01-10T00:00:00Z"),
      hasActiveSubscription: true,
      now: NOW,
    });
    expect(status.claimed).toBe(false);
  });

  it("shows the grace window for a non-paying member whose grant expired", () => {
    const status = computePromotionStatus({
      windowActive: false,
      grant: grant("2026-12-18T00:38:26Z", "2026-12-21T00:38:26Z"),
      hasActiveSubscription: false,
      now: NOW,
    });
    expect(status.claimed).toBe(true);
    expect(status.graceActive).toBe(true);
    expect(status.daysLeft).toBe(0);
    expect(status.graceDaysLeft).toBe(3);
  });

  it("counts the days left on a running grant", () => {
    const status = computePromotionStatus({
      windowActive: false,
      grant: grant("2026-12-28T12:00:00Z"),
      hasActiveSubscription: false,
      now: NOW,
    });
    expect(status.claimed).toBe(true);
    expect(status.graceActive).toBe(false);
    expect(status.daysLeft).toBe(10);
  });

  it("reports nothing when the member never claimed the promotion", () => {
    const status = computePromotionStatus({
      windowActive: false,
      grant: null,
      hasActiveSubscription: false,
      now: NOW,
    });
    expect(status.claimed).toBe(false);
    expect(status.graceActive).toBe(false);
  });
});
