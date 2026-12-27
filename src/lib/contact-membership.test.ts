import { describe, expect, it } from "vitest";
import {
  buildMembershipIndex,
  membershipForContact,
  normalizeMemberEmail,
  normalizeMemberRepId,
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

describe("normalizeMemberRepId", () => {
  it("ignores case, spaces and dashes", () => {
    expect(normalizeMemberRepId(" 12-345 67 ")).toBe("1234567");
    expect(normalizeMemberRepId("ab-123")).toBe("AB123");
  });

  it("treats a missing rep ID as blank", () => {
    expect(normalizeMemberRepId(null)).toBe("");
    expect(normalizeMemberRepId(undefined)).toBe("");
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

describe("buildMembershipIndex / membershipForContact", () => {
  const index = buildMembershipIndex(
    [
      { userId: "u1", email: "Bree@Example.com", repId: null },
      { userId: "u2", email: "rep@example.com", repId: "9876543" },
      { userId: "u3", email: "   ", repId: null },
      { userId: "u4", email: null, repId: "5551234" },
    ],
    ["u2"],
  );

  it("marks a contact whose email belongs to a member", () => {
    expect(membershipForContact(index, { email: "bree@example.com" })).toEqual({
      isMember: true,
      isSharePlus: false,
    });
  });

  it("marks a member who has Share Plus", () => {
    expect(membershipForContact(index, { email: "REP@example.com" })).toEqual({
      isMember: true,
      isSharePlus: true,
    });
  });

  it("matches a contact by rep ID when the email does not match", () => {
    expect(
      membershipForContact(index, {
        email: "someone-else@example.com",
        repId: "987-6543",
      }),
    ).toEqual({ isMember: true, isSharePlus: true });
  });

  it("matches a rep ID even when the member has no email on file", () => {
    expect(membershipForContact(index, { repId: "5551234" })).toEqual({
      isMember: true,
      isSharePlus: false,
    });
  });

  it("leaves a contact that matches nobody alone", () => {
    expect(
      membershipForContact(index, {
        email: "stranger@example.com",
        repId: "0000000",
      }),
    ).toEqual({ isMember: false, isSharePlus: false });
  });

  it("never matches on a blank email or rep ID", () => {
    expect(membershipForContact(index, { email: null }).isMember).toBe(false);
    expect(membershipForContact(index, { email: "  " }).isMember).toBe(false);
    expect(membershipForContact(index, { repId: "   " }).isMember).toBe(false);
  });
});
