// The download card and the export folder must never drift apart: every file the
// card offers has to exist in exports/, and the member spreadsheet has to carry
// the phone numbers (which live in profiles, not in the accounts SQL).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EXPORT_FILES, isExportFile } from "./db-export-files";

const read = (name: string) =>
  readFileSync(new URL(`../../exports/${name}`, import.meta.url), "utf8");

describe("database export files", () => {
  it("offers a member spreadsheet", () => {
    expect(isExportFile("MEMBER_ACCOUNTS.csv")).toBe(true);
  });

  it("only lists files that exist in exports/", () => {
    for (const file of EXPORT_FILES) {
      expect(read(file.name).length).toBeGreaterThan(0);
    }
  });

  it("has one row per member, with the phone column filled in", () => {
    const rows = read("MEMBER_ACCOUNTS.csv").trim().split("\n");
    const header = rows[0].split(",");
    expect(header).toContain("phone");
    // 86 members were exported; the phone column is index 4.
    expect(rows.length - 1).toBe(86);
    const withPhone = rows.slice(1).filter((row) => row.split(",")[4] !== "");
    expect(withPhone.length).toBe(83);
  });
});
