import { describe, expect, it } from "vitest";
import { scoreContestEvents, type ContestEventRow } from "./contest-scoring";

const MEMBER = "member-1";
const OTHER_MEMBER = "member-2";
const eligible = new Set([MEMBER, OTHER_MEMBER]);

const ev = (
  visitor_id: string | null,
  event_type: string,
  user_id = MEMBER,
): ContestEventRow => ({ user_id, visitor_id, event_type });

describe("scoreContestEvents", () => {
  it("counts a prospect's repeated page views only once", () => {
    const scores = scoreContestEvents(
      [
        ev("prospect-a", "view"),
        ev("prospect-a", "view"),
        ev("prospect-a", "view"),
      ],
      eligible,
    );
    expect(scores.get(MEMBER)).toEqual({ clicks: 0, views: 1 });
  });

  it("counts a prospect's Learn More and Shop Now clicks only once", () => {
    const scores = scoreContestEvents(
      [
        ev("prospect-a", "learn_more"),
        ev("prospect-a", "buy_click"),
        ev("prospect-a", "learn_more"),
      ],
      eligible,
    );
    expect(scores.get(MEMBER)).toEqual({ clicks: 1, views: 0 });
  });

  it("counts one view and one click per prospect separately", () => {
    const scores = scoreContestEvents(
      [
        ev("prospect-a", "view"),
        ev("prospect-a", "buy_click"),
        ev("prospect-b", "view"),
      ],
      eligible,
    );
    expect(scores.get(MEMBER)).toEqual({ clicks: 1, views: 2 });
  });

  it("ignores members who are not Share Plus", () => {
    const scores = scoreContestEvents(
      [ev("prospect-a", "view", "not-eligible")],
      eligible,
    );
    expect(scores.has("not-eligible")).toBe(false);
  });

  it("does not score video completions", () => {
    const scores = scoreContestEvents(
      [ev("prospect-a", "completion")],
      eligible,
    );
    expect(scores.get(MEMBER)).toBeUndefined();
  });

  it("counts events without a visitor id individually", () => {
    const scores = scoreContestEvents(
      [ev(null, "view"), ev(null, "view")],
      eligible,
    );
    expect(scores.get(MEMBER)).toEqual({ clicks: 0, views: 2 });
  });
});
