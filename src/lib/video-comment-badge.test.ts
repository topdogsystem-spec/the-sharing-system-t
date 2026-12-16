import { describe, expect, it } from "vitest";
import {
  countUnseenComments,
  type AdminCommentRow,
} from "./video-comment-badge";

const ME = "admin-me";
const OTHER = "admin-other";

function row(adminUserId: string, updatedAt: string): AdminCommentRow {
  return { admin_user_id: adminUserId, updated_at: updatedAt };
}

describe("countUnseenComments", () => {
  it("counts another admin's comment when this admin has never opened the tab", () => {
    expect(
      countUnseenComments([row(OTHER, "2026-12-15T10:00:00.000Z")], ME, null),
    ).toBe(1);
  });

  it("never counts the admin's own comments", () => {
    expect(
      countUnseenComments([row(ME, "2026-12-16T10:00:00.000Z")], ME, null),
    ).toBe(0);
  });

  it("ignores comments that were already seen", () => {
    const rows = [
      row(OTHER, "2026-12-15T10:00:00.000Z"),
      row(OTHER, "2026-12-16T09:00:00.000Z"),
    ];
    expect(countUnseenComments(rows, ME, "2026-12-16T09:00:00.000Z")).toBe(0);
  });

  it("counts a comment left after the admin last looked", () => {
    const rows = [
      row(OTHER, "2026-12-15T10:00:00.000Z"),
      row(OTHER, "2026-12-16T11:00:00.000Z"),
    ];
    expect(countUnseenComments(rows, ME, "2026-12-16T09:00:00.000Z")).toBe(1);
  });
});
