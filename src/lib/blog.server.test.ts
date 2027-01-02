import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { repointBlogPageId } from "./blog.server";

// Editing an article's web address (slug) must not break a share link that was
// already sent: the bundle that carries the article is moved onto its new page
// id, and so is any member's favorite.
describe("repointBlogPageId", () => {
  const oldId = "blog:first-blog-article-of-the-new-year";
  const newId = "blog:3-reasons-dream-wild-cat-food-matters";

  function fakeAdmin(bundles: { token: string; page_ids: string[] }[]) {
    const calls: Array<{ table: string; op: string; payload: unknown }> = [];
    const admin = {
      from(table: string) {
        const record = (op: string, payload: unknown) => {
          calls.push({ table, op, payload });
          return {
            eq: async () => ({ error: null }),
          };
        };
        return {
          select: () => ({
            contains: async () => ({ data: bundles, error: null }),
          }),
          update: (payload: unknown) => record("update", payload),
        };
      },
    } as unknown as SupabaseClient;
    return { admin, calls };
  }

  it("moves the bundle that carries the article onto its new address", async () => {
    const { admin, calls } = fakeAdmin([
      { token: "a2cd2c685ed440af", page_ids: [oldId] },
    ]);
    await repointBlogPageId(admin, oldId, newId);
    expect(calls[0]).toEqual({
      table: "share_bundles",
      op: "update",
      payload: { page_ids: [newId] },
    });
  });

  it("keeps the other pages in the bundle", async () => {
    const { admin, calls } = fakeAdmin([
      { token: "tok", page_ids: ["calculator", oldId] },
    ]);
    await repointBlogPageId(admin, oldId, newId);
    expect(calls[0].payload).toEqual({
      page_ids: ["calculator", newId],
    });
  });

  it("moves a member's favorite of the article too", async () => {
    const { admin, calls } = fakeAdmin([]);
    await repointBlogPageId(admin, oldId, newId);
    expect(calls).toContainEqual({
      table: "favorites",
      op: "update",
      payload: { video_id: newId },
    });
  });
});
