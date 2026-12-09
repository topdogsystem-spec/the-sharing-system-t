// Server-only data layer for release-form shares. Reads/writes the
// release_form_shares table using the admin client (bypasses RLS) — only
// ever reached after the calling server function has verified the caller's
// identity via requireSupabaseAuth, and all queries are scoped to that
// caller's user_id.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type ReleaseFormShareRow = {
  token: string;
  recipientName: string | null;
  signed: boolean;
  signerFirstName: string | null;
  signerLastName: string | null;
  signerEmail: string | null;
  signedAt: string | null;
  createdAt: string;
};

export type ReleaseFormSharesData = {
  shares: ReleaseFormShareRow[];
  total: number;
  signedCount: number;
};

type LooseResult = { data: unknown[] | null; error: unknown };
type LooseBuilder = {
  eq: (col: string, val: string | boolean) => LooseBuilder;
} & PromiseLike<LooseResult>;
const looseFrom = (
  table: string,
  columns: string,
  userId: string,
  excludeDeleted: boolean,
): LooseBuilder =>
  (
    supabaseAdmin as unknown as {
      from: (t: string) => { select: (c: string) => LooseBuilder };
    }
  )
    .from(table)
    .select(columns)
    .eq("user_id", userId)
    .eq("deleted_by_user", !excludeDeleted);

export async function getReleaseFormSharesData(
  userId: string,
): Promise<ReleaseFormSharesData> {
  const res = await looseFrom(
    "release_form_shares",
    "token, recipient_name, signed, signer_first_name, signer_last_name, signer_email, signed_at, created_at",
    userId,
    true,
  );
  const rows = (res.data ?? []) as {
    token: string;
    recipient_name: string | null;
    signed: boolean;
    signer_first_name: string | null;
    signer_last_name: string | null;
    signer_email: string | null;
    signed_at: string | null;
    created_at: string;
  }[];
  const shares: ReleaseFormShareRow[] = rows.map((r) => ({
    token: r.token,
    recipientName: r.recipient_name ?? null,
    signed: r.signed,
    signerFirstName: r.signer_first_name ?? null,
    signerLastName: r.signer_last_name ?? null,
    signerEmail: r.signer_email ?? null,
    signedAt: r.signed_at ?? null,
    createdAt: r.created_at,
  }));
  return {
    shares: shares.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)),
    total: shares.length,
    signedCount: shares.filter((s) => s.signed).length,
  };
}

// Admin: all release-form shares across all reps, joined with the rep's name.
// Includes the signature image + archived flag so the combined admin card can
// show the view/archive actions inline (no separate archive card needed).
export type AdminReleaseFormShareRow = {
  token: string;
  repName: string;
  recipientName: string | null;
  signed: boolean;
  signerFirstName: string | null;
  signerLastName: string | null;
  signerEmail: string | null;
  signedAt: string | null;
  createdAt: string;
  deletedByUser: boolean;
  signatureDataUrl: string | null;
  archived: boolean;
};

export async function getAllReleaseFormShares(): Promise<
  AdminReleaseFormShareRow[]
> {
  const admin = supabaseAdmin;
  const [sharesRes, profilesRes] = await Promise.all([
    admin
      .from("release_form_shares")
      .select(
        "token, user_id, recipient_name, signed, signer_first_name, signer_last_name, signer_email, signed_at, created_at, deleted_by_user, signature_data_url, archived",
      ),
    admin.from("profiles").select("id, first_name, last_name"),
  ]);
  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
  }[];
  const nameById = new Map<string, string>();
  for (const p of profiles) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
  }
  const rows = (sharesRes.data ?? []) as {
    token: string;
    user_id: string;
    recipient_name: string | null;
    signed: boolean;
    signer_first_name: string | null;
    signer_last_name: string | null;
    signer_email: string | null;
    signed_at: string | null;
    created_at: string;
    deleted_by_user: boolean;
    signature_data_url: string | null;
    archived: boolean;
  }[];
  return rows
    .map((r) => ({
      token: r.token,
      repName: nameById.get(r.user_id) ?? "Unknown",
      recipientName: r.recipient_name ?? null,
      signed: r.signed,
      signerFirstName: r.signer_first_name ?? null,
      signerLastName: r.signer_last_name ?? null,
      signerEmail: r.signer_email ?? null,
      signedAt: r.signed_at ?? null,
      createdAt: r.created_at,
      deletedByUser: r.deleted_by_user,
      signatureDataUrl: r.signature_data_url ?? null,
      archived: r.archived,
    }))
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
}

// Admin: all signed release forms (for the archive section), with the
// signature image and archived flag included.
export type SignedReleaseFormRow = {
  token: string;
  repName: string;
  recipientName: string | null;
  signerFirstName: string | null;
  signerLastName: string | null;
  signerEmail: string | null;
  signedAt: string | null;
  signatureDataUrl: string | null;
  archived: boolean;
  createdAt: string;
};

export async function getSignedReleaseFormsData(): Promise<
  SignedReleaseFormRow[]
> {
  const admin = supabaseAdmin;
  const [sharesRes, profilesRes] = await Promise.all([
    admin
      .from("release_form_shares")
      .select(
        "token, user_id, recipient_name, signer_first_name, signer_last_name, signer_email, signed_at, signature_data_url, archived, created_at",
      )
      .eq("signed", true),
    admin.from("profiles").select("id, first_name, last_name"),
  ]);
  const profiles = (profilesRes.data ?? []) as {
    id: string;
    first_name: string | null;
    last_name: string | null;
  }[];
  const nameById = new Map<string, string>();
  for (const p of profiles) {
    const full = [p.first_name, p.last_name].filter(Boolean).join(" ");
    nameById.set(p.id, full || "Unknown");
  }
  const rows = (sharesRes.data ?? []) as {
    token: string;
    user_id: string;
    recipient_name: string | null;
    signer_first_name: string | null;
    signer_last_name: string | null;
    signer_email: string | null;
    signed_at: string | null;
    signature_data_url: string | null;
    archived: boolean;
    created_at: string;
  }[];
  return rows
    .map((r) => ({
      token: r.token,
      repName: nameById.get(r.user_id) ?? "Unknown",
      recipientName: r.recipient_name ?? null,
      signerFirstName: r.signer_first_name ?? null,
      signerLastName: r.signer_last_name ?? null,
      signerEmail: r.signer_email ?? null,
      signedAt: r.signed_at ?? null,
      signatureDataUrl: r.signature_data_url ?? null,
      archived: r.archived,
      createdAt: r.created_at,
    }))
    .sort((a, b) => ((b.signedAt ?? "") > (a.signedAt ?? "") ? 1 : -1));
}

// Public: look up a share token's signed status. Used by the public
// /video-release page to lock the form once it has already been submitted.
// Returns whether the token exists and whether it has been signed.
export async function getReleaseFormShareStatus(
  token: string,
): Promise<{ exists: boolean; signed: boolean }> {
  const admin = supabaseAdmin;
  const { data, error } = await admin
    .from("release_form_shares")
    .select("signed")
    .eq("token", token)
    .maybeSingle();
  if (error || !data) return { exists: false, signed: false };
  return { exists: true, signed: !!data.signed };
}

// Rep-facing delete (from My Sharing Stats): SOFT delete — sets
// deleted_by_user = true on the caller's own row. The row stays in the table
// so the admin dashboard still shows it (marked as "Deleted by user"), and
// the rep's stats card hides it.
export async function deleteReleaseFormShareData(
  userId: string,
  token: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { error } = await admin
    .from("release_form_shares")
    .update({ deleted_by_user: true })
    .eq("token", token)
    .eq("user_id", userId);
  if (error) throw new Error("Could not delete release form share");
  return true;
}

// Admin-facing delete (from the Admin Dashboard): HARD delete — removes the
// row entirely. Only reached after the calling server function verified the
// caller is an admin.
export async function adminDeleteReleaseFormShareData(
  token: string,
): Promise<boolean> {
  const admin = supabaseAdmin;
  const { error } = await admin
    .from("release_form_shares")
    .delete()
    .eq("token", token);
  if (error) throw new Error("Could not delete release form share");
  return true;
}

// Authenticated: record a signed Video Release Form submitted directly by a
// member (no share token — e.g. they clicked "Video Release Form" from the
// Submit Video or Documents page). Inserts a new row already marked signed so
// it appears in the admin archive alongside share-token submissions. The
// calling member's id is recorded as the row owner so the admin views can
// resolve their name.
export async function recordDirectReleaseFormData(
  userId: string,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    signatureDataUrl?: string;
  },
): Promise<string> {
  const admin = supabaseAdmin;
  for (let attempt = 0; attempt < 3; attempt++) {
    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const { error } = await admin.from("release_form_shares").insert({
      token,
      user_id: userId,
      recipient_name: `${input.firstName} ${input.lastName}`.trim(),
      signed: true,
      signer_first_name: input.firstName,
      signer_last_name: input.lastName,
      signer_email: input.email,
      signed_at: new Date().toISOString(),
      signature_data_url: input.signatureDataUrl ?? null,
    });
    if (!error) return token;
  }
  throw new Error("Could not record release form");
}

// Member-facing, read-only: the calling member's own signed Video Release
// Forms, so they can reference what they signed at any time. Scoped strictly
// to the caller's user_id and signed rows; archive status is ignored so an
// admin archiving the record never hides it from the member.
export type MySignedReleaseFormRow = {
  token: string;
  recipientName: string | null;
  signerFirstName: string | null;
  signerLastName: string | null;
  signerEmail: string | null;
  signedAt: string | null;
  signatureDataUrl: string | null;
  createdAt: string;
};

export async function getMySignedReleaseFormsData(
  userId: string,
): Promise<MySignedReleaseFormRow[]> {
  const { data, error } = await supabaseAdmin
    .from("release_form_shares")
    .select(
      "token, recipient_name, signer_first_name, signer_last_name, signer_email, signed_at, signature_data_url, created_at",
    )
    .eq("user_id", userId)
    .eq("signed", true)
    .order("signed_at", { ascending: false });
  if (error) throw new Error("Could not load your release forms");
  return (data ?? []).map((r) => ({
    token: r.token,
    recipientName: r.recipient_name,
    signerFirstName: r.signer_first_name,
    signerLastName: r.signer_last_name,
    signerEmail: r.signer_email,
    signedAt: r.signed_at,
    signatureDataUrl: r.signature_data_url,
    createdAt: r.created_at,
  }));
}
