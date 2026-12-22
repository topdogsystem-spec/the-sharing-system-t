import { describe, expect, it } from "vitest";
import { recencyBonus, scoreContact, tierForScore } from "./contact-scoring";

const NOW = new Date("2026-12-22T12:00:00.000Z");
const daysAgo = (n: number) =>
  new Date(NOW.getTime() - n * 86_400_000).toISOString();

const base = {
  pageViews: 0,
  buyClicks: 0,
  completions: 0,
  linksSent: 0,
  purchased: false,
  lastActivityAt: null as string | null,
  now: NOW,
};

describe("scoreContact", () => {
  it("scores a brand-new contact with no activity as cold", () => {
    const { score, tier } = scoreContact({ ...base });
    expect(score).toBe(0);
    expect(tier).toBe("cold");
  });

  it("treats a recorded purchase as a hot prospect on its own", () => {
    const { score, tier } = scoreContact({ ...base, purchased: true });
    expect(score).toBe(20);
    expect(tier).toBe("cool");
  });

  it("puts a prospect with clicks, completions and a recent send in the hot tier", () => {
    const { score, tier } = scoreContact({
      ...base,
      pageViews: 4,
      buyClicks: 3,
      completions: 2,
      linksSent: 2,
      lastActivityAt: daysAgo(1),
    });
    // 4*2 + 3*9 + 2*5 + 2*2 + 15 = 8 + 27 + 10 + 4 + 15 = 64
    expect(score).toBe(64);
    expect(tier).toBe("hot");
  });

  it("drops the same engagement out of the hot tier once the prospect goes quiet", () => {
    const engaged = {
      ...base,
      pageViews: 4,
      buyClicks: 3,
      completions: 2,
      linksSent: 2,
    };
    const recent = scoreContact({ ...engaged, lastActivityAt: daysAgo(1) });
    const stale = scoreContact({ ...engaged, lastActivityAt: daysAgo(45) });
    expect(recent.score).toBe(64);
    expect(stale.score).toBe(49);
    expect(stale.tier).toBe("warm");
  });

  it("caps the score at 100 no matter how much activity there is", () => {
    const { score } = scoreContact({
      ...base,
      pageViews: 500,
      buyClicks: 500,
      completions: 500,
      linksSent: 500,
      purchased: true,
      lastActivityAt: daysAgo(0),
    });
    expect(score).toBe(100);
  });
});

describe("recencyBonus", () => {
  it("pays 15 within two days, 10 within a week, 5 within two weeks, then nothing", () => {
    expect(recencyBonus(daysAgo(0), NOW)).toBe(15);
    expect(recencyBonus(daysAgo(2), NOW)).toBe(15);
    expect(recencyBonus(daysAgo(5), NOW)).toBe(10);
    expect(recencyBonus(daysAgo(12), NOW)).toBe(5);
    expect(recencyBonus(daysAgo(30), NOW)).toBe(0);
    expect(recencyBonus(null, NOW)).toBe(0);
  });
});

describe("tierForScore", () => {
  it("maps scores onto the four tiers at the documented thresholds", () => {
    expect(tierForScore(0)).toBe("cold");
    expect(tierForScore(9)).toBe("cold");
    expect(tierForScore(10)).toBe("cool");
    expect(tierForScore(29)).toBe("cool");
    expect(tierForScore(30)).toBe("warm");
    expect(tierForScore(59)).toBe("warm");
    expect(tierForScore(60)).toBe("hot");
    expect(tierForScore(100)).toBe("hot");
  });
});
