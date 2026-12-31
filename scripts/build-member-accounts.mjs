// Builds exports/MEMBER_ACCOUNTS.csv — one readable row per member, with the
// phone number that lives in public.profiles (not in auth.users).
//
// Reads the already-verified export files, so the CSV can never drift from the
// SQL dump. Run: node scripts/build-member-accounts.mjs
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url).pathname;

/** Every parenthesised tuple in a file, as arrays of string|null values. */
function tuples(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "(") {
      i += 1;
      continue;
    }
    const values = [];
    let cur = "";
    let quoted = false;
    let isNull = false;
    let started = false;
    i += 1;
    for (; i < text.length; i += 1) {
      const c = text[i];
      if (quoted) {
        if (c === "'" && text[i + 1] === "'") {
          cur += "'";
          i += 1;
        } else if (c === "'") {
          quoted = false;
        } else {
          cur += c;
        }
        continue;
      }
      if (c === "'") {
        quoted = true;
        started = true;
        continue;
      }
      if (c === ",") {
        values.push(isNull ? null : cur.trim());
        cur = "";
        isNull = false;
        started = false;
        continue;
      }
      if (c === ")") {
        values.push(isNull ? null : cur.trim());
        i += 1;
        break;
      }
      if (!started && text.slice(i, i + 4) === "NULL") {
        isNull = true;
        i += 3;
        continue;
      }
      cur += c;
    }
    out.push(values);
  }
  return out;
}

const read = (p) => readFileSync(root + p, "utf8");

// auth.users — id, instance_id, aud, role, email, email_confirmed_at,
// created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_sso, is_anon
const users = new Map();
for (const line of read("exports/02_auth_users.sql").split("\n")) {
  if (!line.startsWith("INSERT INTO auth.users")) continue;
  const [row] = tuples(line.slice(line.indexOf("VALUES")));
  if (!row) continue;
  users.set(row[0], {
    id: row[0],
    email: row[4] ?? "",
    createdAt: row[6] ?? "",
  });
}

// profiles — id, first_name, last_name, phone, sms_consent, created_at,
// updated_at, affiliate_id, chat_color, default_library_category
const profiles = new Map();
for (const row of tuples(read("exports/data/profiles.sql"))) {
  if (row.length < 8) continue;
  profiles.set(row[0], {
    firstName: row[1] ?? "",
    lastName: row[2] ?? "",
    phone: row[3] ?? "",
    smsConsent: row[4] ?? "",
    affiliateId: row[7] ?? "",
  });
}

// user_roles — id, user_id, role, created_at
const roles = new Map();
for (const row of tuples(read("exports/data/user_roles.sql"))) {
  if (row.length < 3) continue;
  const list = roles.get(row[1]) ?? [];
  list.push(row[2]);
  roles.set(row[1], list);
}

const cell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const header = [
  "member_id",
  "email",
  "first_name",
  "last_name",
  "phone",
  "sms_consent",
  "affiliate_id",
  "roles",
  "signed_up_at",
];

const rows = [...users.values()]
  .map((u) => {
    const p = profiles.get(u.id) ?? {};
    return {
      ...u,
      firstName: p.firstName ?? "",
      lastName: p.lastName ?? "",
      phone: p.phone ?? "",
      smsConsent: p.smsConsent ?? "",
      affiliateId: p.affiliateId ?? "",
      roles: (roles.get(u.id) ?? []).sort().join("|"),
    };
  })
  .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

const csv = [
  header.join(","),
  ...rows.map((r) =>
    [
      r.id,
      r.email,
      r.firstName,
      r.lastName,
      r.phone,
      r.smsConsent,
      r.affiliateId,
      r.roles,
      r.createdAt,
    ]
      .map(cell)
      .join(","),
  ),
].join("\n");

writeFileSync(root + "exports/MEMBER_ACCOUNTS.csv", `${csv}\n`);

const withPhone = rows.filter((r) => r.phone).length;
console.log(`members: ${rows.length}`);
console.log(`with a phone number: ${withPhone}`);
console.log(`without: ${rows.length - withPhone}`);
