// The files in the "db-exports" storage bucket that the super admin can
// download (see DatabaseExportCard and /api/db-export).
//
// Client-safe: no server imports here, so both the download card and the
// server route can share the same whitelist. The route refuses any name that
// is not in this list, so the endpoint can never be used to read something
// else out of the bucket.

export type ExportFile = {
  /** Object name in the bucket — also the name the browser saves it as. */
  name: string;
  /** Short headline shown on the download card. */
  title: string;
  /** One line explaining when to use this file. */
  hint: string;
  /** Size in bytes when the export was taken (display only). */
  bytes: number;
};

export const EXPORT_FILES: ExportFile[] = [
  {
    name: "RESTORE_ALL.sql",
    title: "Everything, one file (restore)",
    hint: "Schema, all 86 accounts, all 10,856 rows and the row-count check. Paste this one file into the new server.",
    bytes: 2389104,
  },
  {
    name: "ALL_DATA.csv",
    title: "Everything, one file (spreadsheet)",
    hint: "All 10,856 rows of all 38 tables in one spreadsheet: table, row number, and the row's data. For reading and checking — it cannot rebuild the site.",
    bytes: 3362096,
  },
  {
    name: "MEMBER_ACCOUNTS.csv",
    title: "Member accounts (spreadsheet)",
    hint: "All 86 members in one readable list: name, email, phone, SMS consent, rep ID and roles. The phone number lives in the profiles table, not in the accounts file.",
    bytes: 11412,
  },
  {
    name: "01_schema.sql",
    title: "1 · Schema only",
    hint: "Tables, policies, grants, functions and triggers. Use this if the new console chokes on the big file.",
    bytes: 120412,
  },
  {
    name: "02_auth_users.sql",
    title: "2 · Member accounts",
    hint: "The 86 accounts with their original IDs. Run after the schema. Phone numbers are not here — they live in the profiles table (part 3), or read them in the member spreadsheet.",
    bytes: 97667,
  },
  {
    name: "03_data.sql",
    title: "3 · All the data",
    hint: "Every row of every table, in one rollback-safe transaction.",
    bytes: 2165128,
  },
  {
    name: "04_verify.sql",
    title: "4 · Verification",
    hint: "Run last — every table should read 'match'.",
    bytes: 3783,
  },
  {
    name: "README.md",
    title: "Restore playbook",
    hint: "The step-by-step instructions, including what does not travel in SQL.",
    bytes: 7424,
  },
  {
    name: "row_counts.csv",
    title: "Row counts",
    hint: "How many rows each table held when the export was taken.",
    bytes: 1173,
  },
  {
    name: "storage-files.csv",
    title: "Uploaded files list",
    hint: "The 12 uploaded images/videos to re-upload by hand, with their bucket paths.",
    bytes: 846,
  },
];

/** True only for the exact file names above. */
export function isExportFile(name: string): boolean {
  return EXPORT_FILES.some((file) => file.name === name);
}

/** "2.4 MB" / "98 KB" for the download card. */
export function formatExportBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
