import { describe, expect, it } from "vitest";
import { recencyBonus, scoreContact, tierForScore } from "./contact-scoring";

const NOW = new Date("2026-12-22T12:00:00.000Z");
const daysAgo = (n: number) =>
  new Date(NOW.getTime() - n * 86_400_000).toISOString();

const base = {
  pageViews: 0,
  buyClicks: 0,
  learnMoreClicks: 0,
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

  it("adds no points for a recorded purchase on its own", () => {
    const { score, tier } = scoreContact({ ...base, purchased: true });
    expect(score).toBe(0);
    expect(tier).toBe("cold");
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

  it("makes a prospect hot on a single Buy Now click, with no other activity", () => {
    const { score, tier } = scoreContact({ ...base, buyClicks: 1 });
    // 1*9 = 9, floored to the Hot threshold so the number matches the pill
    expect(score).toBe(60);
    expect(tier).toBe("hot");
  });

  it("keeps a Buy Now clicker hot even after they go quiet", () => {
    const { score, tier } = scoreContact({
      ...base,
      buyClicks: 1,
      lastActivityAt: daysAgo(45),
    });
    expect(score).toBe(60);
    expect(tier).toBe("hot");
  });

  it("makes a prospect warm on a single Learn More click, with no other activity", () => {
    const { score, tier } = scoreContact({ ...base, learnMoreClicks: 1 });
    // 1*9 = 9, floored to the Warm threshold
    expect(score).toBe(30);
    expect(tier).toBe("warm");
  });

  it("keeps a Learn More clicker warm even after they go quiet", () => {
    const { score, tier } = scoreContact({
      ...base,
      learnMoreClicks: 1,
      lastActivityAt: daysAgo(45),
    });
    expect(score).toBe(30);
    expect(tier).toBe("warm");
  });

  it("lets a Buy Now click outrank a Learn More click", () => {
    const { score, tier } = scoreContact({
      ...base,
      buyClicks: 1,
      learnMoreClicks: 1,
    });
    expect(score).toBe(60);
    expect(tier).toBe("hot");
  });

  it("keeps scoring upward from a Learn More click", () => {
    const { score, tier } = scoreContact({
      ...base,
      pageViews: 4,
      learnMoreClicks: 1,
      completions: 2,
      linksSent: 2,
      lastActivityAt: daysAgo(1),
    });
    // 4*2 + 1*9 + 2*5 + 2*2 + 15 = 8 + 9 + 10 + 4 + 15 = 46
    expect(score).toBe(46);
    expect(tier).toBe("warm");
  });

  it("pays Learn More clicks the same 9 points as Buy Now clicks, capped at 5", () => {
    const five = scoreContact({ ...base, learnMoreClicks: 5 });
    // 5*9 = 45 — above the Warm floor, still short of Hot
    expect(five.score).toBe(45);
    expect(five.tier).toBe("warm");

    const ten = scoreContact({ ...base, learnMoreClicks: 10 });
    expect(ten.score).toBe(45);
  });

  it("keeps scoring upward from a Buy Now click up to the 100 cap", () => {
    const { score, tier } = scoreContact({
      ...base,
      pageViews: 4,
      buyClicks: 2,
      completions: 2,
      linksSent: 2,
      lastActivityAt: daysAgo(1),
    });
    // 4*2 + 2*9 + 2*5 + 2*2 + 15 = 8 + 18 + 10 + 4 + 15 = 55, floored to 60
    expect(score).toBe(60);
    expect(tier).toBe("hot");
  });

  it("drops engagement out of the hot tier once the prospect goes quiet", () => {
    const engaged = {
      ...base,
      pageViews: 4,
      completions: 2,
      linksSent: 2,
    };
    const recent = scoreContact({ ...engaged, lastActivityAt: daysAgo(1) });
    const stale = scoreContact({ ...engaged, lastActivityAt: daysAgo(45) });
    // 4*2 + 2*5 + 2*2 + 15 = 37 (warm); without recency 22 (cool)
    expect(recent.score).toBe(37);
    expect(recent.tier).toBe("warm");
    expect(stale.score).toBe(22);
    expect(stale.tier).toBe("cool");
  });

  it("caps the score at 100 no matter how much activity there is", () => {
    const { score } = scoreContact({
      ...base,
      pageViews: 500,
      buyClicks: 500,
      learnMoreClicks: 500,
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
