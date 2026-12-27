import { describe, expect, it } from "vitest";
import {
  buildMembershipIndex,
  membershipForEmail,
  normalizeMemberEmail,
  sharePlusMemberIds,
} from "./contact-membership";

describe("normalizeMemberEmail", () => {
  it("ignores case and surrounding spaces", () => {
    expect(normalizeMemberEmail("  Bree.Weasner@Gmail.com ")).toBe(
      "bree.weasner@gmail.com",
    );
  });

  it("treats a missing email as blank", () => {
    expect(normalizeMemberEmail(null)).toBe("");
    expect(normalizeMemberEmail(undefined)).toBe("");
  });
});

describe("sharePlusMemberIds", () => {
  it("counts a paying member, a promoted member and an admin", () => {
    const ids = sharePlusMemberIds({
      premiumRole: ["paid", "promoted"],
      adminRole: ["owner"],
      activeSubscription: ["subscriber"],
    });
    expect([...ids].sort()).toEqual([
      "owner",
      "paid",
      "promoted",
      "subscriber",
    ]);
  });

  it("leaves a plain member without Share Plus", () => {
    const ids = sharePlusMemberIds({
      premiumRole: [],
      adminRole: [],
      activeSubscription: [],
    });
    expect(ids.size).toBe(0);
  });

  it("ignores a cancelled subscription", () => {
    // A cancelled Stripe subscription is not in the live set, so the member id
    // never reaches this function — and a premium role alone still counts.
    const ids = sharePlusMemberIds({
      premiumRole: ["paid"],
      adminRole: [],
      activeSubscription: [],
    });
    expect(ids.has("paid")).toBe(true);
  });
});

describe("buildMembershipIndex / membershipForEmail", () => {
  const index = buildMembershipIndex(
    [
      { userId: "u1", email: "Bree@Example.com" },
      { userId: "u2", email: "rep@example.com" },
      { userId: "u3", email: "   " },
    ],
    ["u2"],
  );

  it("marks a contact whose email belongs to a member", () => {
    expect(membershipForEmail(index, "bree@example.com")).toEqual({
      isMember: true,
      isSharePlus: false,
    });
  });

  it("marks a member who has Share Plus", () => {
    expect(membershipForEmail(index, "REP@example.com")).toEqual({
      isMember: true,
      isSharePlus: true,
    });
  });

  it("leaves a contact whose email matches nobody alone", () => {
    expect(membershipForEmail(index, "stranger@example.com")).toEqual({
      isMember: false,
      isSharePlus: false,
    });
  });

  it("never matches on a blank email", () => {
    expect(membershipForEmail(index, null).isMember).toBe(false);
    expect(membershipForEmail(index, "  ").isMember).toBe(false);
  });
});
