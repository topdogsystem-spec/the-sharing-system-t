import { describe, expect, it } from "vitest";
import { isLiveSubscriptionStatus } from "./subscription-status";

describe("isLiveSubscriptionStatus", () => {
  it("keeps access while Stripe is retrying a failed payment", () => {
    expect(isLiveSubscriptionStatus("past_due")).toBe(true);
  });

  it("keeps access for an active or trialing subscription", () => {
    expect(isLiveSubscriptionStatus("active")).toBe(true);
    expect(isLiveSubscriptionStatus("trialing")).toBe(true);
  });

  it("drops access once the subscription has ended", () => {
    expect(isLiveSubscriptionStatus("canceled")).toBe(false);
    expect(isLiveSubscriptionStatus("unpaid")).toBe(false);
    expect(isLiveSubscriptionStatus("incomplete_expired")).toBe(false);
  });

  it("treats a missing status as no access", () => {
    expect(isLiveSubscriptionStatus(null)).toBe(false);
    expect(isLiveSubscriptionStatus(undefined)).toBe(false);
  });
});
