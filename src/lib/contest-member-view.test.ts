import { describe, expect, it } from "vitest";

import { toMemberLeaderboard } from "./contest-member-view";

/**
 * The member-facing leaderboard on the home page must show names only. These
 * assertions pin that rule: no counts and no emails may survive the mapping,
 * even when the admin rows carry them.
 */
describe("toMemberLeaderboard", () => {
  const adminBoard = {
    status: "live" as const,
    daysLeft: 13,
    clickLeaders: [
      {
        name: "Shirley Clark",
        clicks: 42,
        views: 9,
        email: "shirley@example.com",
      },
      {
        name: "Kelly Schmidt",
        clicks: 31,
        views: 4,
        email: "kelly@example.com",
      },
    ],
    viewLeaders: [
      {
        name: "Amelia Johnson",
        clicks: 12,
        views: 88,
        email: "amelia@example.com",
      },
    ],
  };

  it("keeps the ranked names in order", () => {
    const view = toMemberLeaderboard(adminBoard);
    expect(view.clickLeaders.map((r) => r.name)).toEqual([
      "Shirley Clark",
      "Kelly Schmidt",
    ]);
    expect(view.viewLeaders.map((r) => r.name)).toEqual(["Amelia Johnson"]);
  });

  it("drops every field except the name", () => {
    const view = toMemberLeaderboard(adminBoard);
    expect(Object.keys(view.clickLeaders[0])).toEqual(["name"]);
    expect(Object.keys(view.viewLeaders[0])).toEqual(["name"]);
  });

  it("never exposes counts or emails anywhere in the payload", () => {
    const serialized = JSON.stringify(toMemberLeaderboard(adminBoard));
    expect(serialized).not.toContain("clicks");
    expect(serialized).not.toContain("views");
    expect(serialized).not.toContain("@example.com");
    expect(serialized).not.toContain("42");
  });

  it("carries the contest status and days left through", () => {
    const view = toMemberLeaderboard(adminBoard);
    expect(view.status).toBe("live");
    expect(view.daysLeft).toBe(13);
  });
});
