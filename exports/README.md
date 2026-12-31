# Moving The Sharing System to a new server

This folder is a complete, verified copy of everything in the database, and the
steps below rebuild it on a fresh server. It was generated from the live
database on **December 28, 2026**.

| File | What it is |
| --- | --- |
| **`RESTORE_ALL.sql`** | **Everything in one file — for restoring.** The four numbered files below, joined in the order they must run. Paste this single file into the new server's SQL console and the whole database is rebuilt. |
| **`ALL_DATA.csv`** | **Everything in one file — for reading.** All 10,856 rows of all 38 tables in one spreadsheet: a `table` column, a `row` number, and the row's `data` as JSON. Opens in Excel, Numbers or Google Sheets. It is a copy of the data only — it cannot rebuild the site (no table structure, no accounts, no policies). |
| **`MEMBER_ACCOUNTS.csv`** | **The 86 members in one readable list** — name, email, **phone**, SMS consent, rep ID and roles. The phone number is stored in the `profiles` table, not in the accounts file, so this is the easy place to read it. |
| `01_schema.sql` | Every table, column, index, function, trigger, grant and security policy, built from the project's 99 migrations in the order they were applied. |
| `02_auth_users.sql` | The 86 member accounts (`auth.users` + `auth.identities`), so everyone keeps the same account ID. No passwords — see below. |
| `03_data.sql` | Every row of every table: 10,856 rows across 41 tables. This is what makes the site look and behave the same. |
| `04_verify.sql` | Row-by-row count check. Run it after the restore; every line should read `match`. |
| `row_counts.csv` | How many rows each table had when the export was taken. |
| `storage-files.csv` | The 12 uploaded files (announcement images, submitted videos). These are **not** in the SQL — see "What has to be redone by hand". |
| `data/` | The same rows as `03_data.sql`, one file per table, if you prefer to restore selectively. |

**Getting these files:** every file in this folder can also be downloaded one at
a time from the website — sign in as the super admin, open **Super Admin → Data
Export**, and click **Download** next to any file. They are the same files; the
download button exists so you don't have to unzip the whole codebase to get
`RESTORE_ALL.sql`.

**If you only want one file, use `RESTORE_ALL.sql`.** It is the four numbered
files joined together, so you can skip steps 3 and 4 below and just paste it
once. The numbered files are still there separately if you would rather run
them one at a time.

**`ALL_DATA.csv` is not a substitute for `RESTORE_ALL.sql`.** A CSV is a flat
table, so one file cannot hold 38 different table shapes plus the structure,
the accounts and the security rules. Think of it as the readable copy: it is
what you open when you want to see or check what is in the database, not what
you feed a new server.

Every row was verified against the live database: the counts in
`row_counts.csv` match exactly, and all 10,856 restored rows were checked for
correct column counts and SQL escaping.

---

## What carries over

- **Members and their accounts** — same user IDs, emails, sign-up dates, and the
  admin / premium roles (`user_roles`), so admin access works on day one.
- **Sharing stats** — every share link, bundle, page view, Shop Now click,
  Learn More click, video completion and watch marker.
- **The contact manager** — all 152 contacts, their orders, calculator plans,
  field-rep / client flags and membership matches.
- **The calculator** — saved plans and restore codes.
- **Support** — all 34 tickets, 86 replies and read markers, plus the admin chat.
- **Content** — announcements, video testimonials, reviews, aliases, submissions,
  the food-product and competitor-brand reference tables.
- **Analytics** — sign-ins, copy-link clicks, agreement acceptances, workflow triggers.

## What does NOT carry over

1. **Passwords.** A password can never be read out of the database, so it cannot
   be exported. Every member (and you) signs in once with **Forgot password**
   after the move — the app already has that flow at `/reset-password`.
2. **Uploaded files.** The 9 announcement images and 3 submitted videos listed in
   `storage-files.csv` must be downloaded from the current server and re-uploaded
   to the new one (≈310 MB, mostly the three videos). Announcement bodies store
   the file names, so once the files are re-uploaded to the `announcements`
   bucket with the same names, the images reappear.
3. **Subscriptions and payments.** Those live with the payment processor, not in
   the website. Members' Stripe subscriptions keep billing — but on the new
   server the payment integration has to be connected again so the webhook and
   the "Manage subscription" button point at the right place. Re-check the
   `premium_subscriptions` rows and the webhook URL after the move.
4. **API keys and secrets** configured in this builder (payment keys, YouTube
   lookups, anything under Settings → Secrets) have to be entered again on the
   new server. Nothing secret is stored in this folder or in the database.
5. **The published domain.** Share links are stored as tokens, so an old link
   like `/b/0fd6514fe58d47e1` works on any server that has this data — but the
   full URL only keeps working if the same domain is pointed at the new server.

---

## The order matters

Do these in sequence. Steps 3–5 are the restore; steps 1–2 prepare the new server.

### 1. Copy the code

Download the codebase from the builder (More → Download Codebase) and open it on
the new server. `supabase/migrations/` in that code is the same history as
`01_schema.sql`, so you only need one of the two paths below — not both.

### 2. Create the schema on the new server

Use **either**:

- **A — replay the migrations (recommended if you are on this builder again).**
  Ask the builder on the new server to "apply the migrations in
  `supabase/migrations` in filename order". It applies the same 99 steps that
  built this database, so the schema is identical by construction.
- **B — paste `01_schema.sql`.** Open the new project's Cloud database SQL
  console and run the file. It is the same statements, concatenated.

Either way the schema ends up with a few seed rows (a couple of testimonials,
the food-product and competitor-brand lists, some roles). Step 4 clears those
so the real data below replaces them cleanly.

### 3. Restore the member accounts

Run **`02_auth_users.sql`** against the new database, as the owner/service role.
This recreates all 86 accounts with their original IDs — which is what keeps
every "who sent this", "who owns this contact" reference pointing at the right
person.

> **Shortcut:** if you are pasting **`RESTORE_ALL.sql`**, this step and step 4
> are already inside that one file — skip to step 5.

### 4. Restore the data

Run **`03_data.sql`**. It runs in a single transaction: it clears every table,
then inserts all 10,856 rows in dependency order, with the original timestamps
(the `updated_at` triggers are paused for the duration so nothing gets stamped
with today's date). If anything fails, the whole thing rolls back and the
database is left untouched.

### 5. Verify

Run **`04_verify.sql`**. Every row compares the number of rows in the new
database against `row_counts.csv`; all 41 tables should say `match`.

### 6. Re-upload the files and reconnect the pieces

- Upload the 12 files from `storage-files.csv` to the same bucket names
  (`announcements` public, `video-submissions` private).
- Reconnect the payment integration and confirm the webhook URL.
- Re-enter any API keys/secrets.
- Point the domain at the new server if you want old links to keep working.

### 7. Test with a real member

Sign in with a known test account using **Forgot password**, then check: the
profile page, My Sharing Stats, one contact in the contact manager (with its
orders and Calc Stats), the leaderboard, and one old share link.

---

## Notes

- **Phone numbers are not in `02_auth_users.sql`.** They are stored per member
  in the `profiles` table (`public.profiles.phone`), which is restored by
  `03_data.sql` / `RESTORE_ALL.sql`. Read them in one place in
  `MEMBER_ACCOUNTS.csv`: 83 of the 86 members have a number on file.
- Share links, restore codes and calculator codes are plain data, so they keep
  working unchanged after the move.
- `premium_subscriptions` and `premium_promotion_grants` are restored as they
  were. If the payment integration is not reconnected, the app will still show
  members as Share Plus (the data says so) but the Stripe portal button will
  fail until it is.
- `sign_in_events`, `video_views`, `share_page_events` and the other analytics
  tables are only appended to, so the restore is a clean cut-over: nothing that
  happens on the old server after this export will exist on the new one. Take
  the export again if you need those last few days.
