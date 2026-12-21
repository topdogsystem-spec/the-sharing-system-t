import { describe, expect, it } from "vitest";
import {
  isPremiumFromSignals,
  isShareEntitledFromSignals,
} from "./premium-entitlement";

// The reported bug: a paying subscriber whose 'premium' role row was missing
// saw the Sharing Plus Link button but every copy attempt failed, because the
// client counted the active subscription and the server only counted the role.
describe("Share Plus entitlement", () => {
  it("treats an active subscription without the premium role as entitled", () => {
    const signals = {
      premiumRole: false,
      adminRole: false,
      activeSubscription: true,
    };
    expect(isPremiumFromSignals(signals)).toBe(true);
    expect(isShareEntitledFromSignals(signals)).toBe(true);
  });

  it("treats the premium role without a subscription as entitled", () => {
    const signals = {
      premiumRole: true,
      adminRole: false,
      activeSubscription: false,
    };
    expect(isPremiumFromSignals(signals)).toBe(true);
    expect(isShareEntitledFromSignals(signals)).toBe(true);
  });

  it("treats an admin as entitled", () => {
    const signals = {
      premiumRole: false,
      adminRole: true,
      activeSubscription: false,
    };
    expect(isShareEntitledFromSignals(signals)).toBe(true);
  });

  it("does not entitle a member with no role and no subscription", () => {
    const signals = {
      premiumRole: false,
      adminRole: false,
      activeSubscription: false,
    };
    expect(isPremiumFromSignals(signals)).toBe(false);
    expect(isShareEntitledFromSignals(signals)).toBe(false);
  });
});
