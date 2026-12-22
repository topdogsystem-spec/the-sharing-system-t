import { describe, expect, it } from "vitest";
import {
  AUTH_USER_PAGE_SIZE,
  findUserByEmailAcrossPages,
  type LookupUser,
} from "./auth-user-lookup";

// Builds a fake auth user list of `count` users, newest first, with the
// target email planted at `targetIndex` (or absent when null).
function makeUsers(count: number, targetIndex: number | null): LookupUser[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `user-${i}`,
    email: i === targetIndex ? "bweasner@gmail.com" : `member-${i}@example.com`,
  }));
}

// Fake page fetcher that serves the list in pages of AUTH_USER_PAGE_SIZE.
function pagedFetcher(all: LookupUser[]) {
  const requestedPages: number[] = [];
  const fetchPage = async (page: number, perPage: number) => {
    requestedPages.push(page);
    const start = (page - 1) * perPage;
    return { users: all.slice(start, start + perPage), error: null };
  };
  return { fetchPage, requestedPages };
}

describe("findUserByEmailAcrossPages", () => {
  it("finds a member who is not on the first page", async () => {
    // 3 full pages; the member sits on the last one. Single-page lookups
    // (the original bug) returned null here.
    const all = makeUsers(AUTH_USER_PAGE_SIZE * 3, AUTH_USER_PAGE_SIZE * 2 + 5);
    const { fetchPage, requestedPages } = pagedFetcher(all);

    const result = await findUserByEmailAcrossPages(
      "bweasner@gmail.com",
      fetchPage,
    );

    expect(result.error).toBeNull();
    expect(result.user?.id).toBe(`user-${AUTH_USER_PAGE_SIZE * 2 + 5}`);
    expect(requestedPages).toEqual([1, 2, 3]);
  });

  it("stops after the first page when the member is on it", async () => {
    const all = makeUsers(AUTH_USER_PAGE_SIZE * 3, 7);
    const { fetchPage, requestedPages } = pagedFetcher(all);

    const result = await findUserByEmailAcrossPages(
      "bweasner@gmail.com",
      fetchPage,
    );

    expect(result.user?.id).toBe("user-7");
    expect(requestedPages).toEqual([1]);
  });

  it("returns no user and no error when the email is absent", async () => {
    const all = makeUsers(AUTH_USER_PAGE_SIZE + 10, null);
    const { fetchPage, requestedPages } = pagedFetcher(all);

    const result = await findUserByEmailAcrossPages(
      "bweasner@gmail.com",
      fetchPage,
    );

    expect(result.user).toBeNull();
    expect(result.error).toBeNull();
    expect(requestedPages).toEqual([1, 2]);
  });

  it("matches regardless of email casing and padding", async () => {
    const all = makeUsers(5, 2);
    const { fetchPage } = pagedFetcher(all);

    const result = await findUserByEmailAcrossPages(
      "  BWEASNER@GMAIL.COM  ",
      fetchPage,
    );

    expect(result.user?.id).toBe("user-2");
  });

  it("surfaces a page fetch failure instead of reporting 'no such member'", async () => {
    const fetchPage = async () => ({
      users: [] as LookupUser[],
      error: "listUsers failed",
    });

    const result = await findUserByEmailAcrossPages(
      "bweasner@gmail.com",
      fetchPage,
    );

    expect(result.user).toBeNull();
    expect(result.error).toBe("listUsers failed");
  });
});
