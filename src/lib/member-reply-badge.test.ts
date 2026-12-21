import { describe, expect, it } from "vitest";
import {
  countUnreadMemberReplies,
  totalUnreadMemberReplies,
} from "./member-reply-badge";

// The rule the admin badge depends on: a member replying to an existing ticket
// must raise a count, and that count must clear only for the admin who opened
// the ticket.
describe("member reply badge", () => {
  const replies = [
    { id: "r1", ticket_id: "t1" },
    { id: "r2", ticket_id: "t1" },
    { id: "r3", ticket_id: "t2" },
  ];

  it("counts every unread member reply, grouped by ticket", () => {
    const counts = countUnreadMemberReplies(replies, []);
    expect(counts.get("t1")).toBe(2);
    expect(counts.get("t2")).toBe(1);
    expect(totalUnreadMemberReplies(counts)).toBe(3);
  });

  it("stops counting a reply once the viewing admin opened it", () => {
    const counts = countUnreadMemberReplies(replies, ["r1", "r2"]);
    expect(counts.has("t1")).toBe(false);
    expect(counts.get("t2")).toBe(1);
    expect(totalUnreadMemberReplies(counts)).toBe(1);
  });

  it("is zero when there are no member replies", () => {
    expect(totalUnreadMemberReplies(countUnreadMemberReplies([], []))).toBe(0);
  });
});
