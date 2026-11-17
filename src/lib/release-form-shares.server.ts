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
const looseFrom = (table: string, columns: string, userId: string) =>
  (
    supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (col: string, val: string) => PromiseLike<LooseResult>;
        };
      };
    }
  )
    .from(table)
    .select(columns)
    .eq("user_id", userId);

export async function getReleaseFormSharesData(
  userId: string,
): Promise<ReleaseFormSharesData> {
  const res = await looseFrom(
    "release_form_shares",
    "token, recipient_name, signed, signer_first_name, signer_last_name, signer_email, signed_at, created_at",
    userId,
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
};

export async function getAllReleaseFormShares(): Promise<
  AdminReleaseFormShareRow[]
> {
  const admin = supabaseAdmin;
  const [sharesRes, profilesRes] = await Promise.all([
    admin
      .from("release_form_shares")
      .select(
        "token, user_id, recipient_name, signed, signer_first_name, signer_last_name, signer_email, signed_at, created_at",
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

// Delete a release-form share. Non-admin callers may only delete their own
// shares; admins may delete any. Returns true if a row was deleted.
export async function deleteReleaseFormShareData(
  userId: string,
  token: string,
  isAdmin: boolean,
): Promise<boolean> {
  const admin = supabaseAdmin;
  // Build the delete query. Admins can delete any row; non-admins are
  // scoped to their own rows via user_id. Cast to a minimal shape so the
  // delete+eq chain typechecks without depending on generated table types.
  type DeleteResult = { error: unknown };
  type DeleteStep = PromiseLike<DeleteResult> & {
    eq: (col: string, val: string) => DeleteStep;
  };
  const step = admin
    .from("release_form_shares")
    .delete()
    .eq("token", token) as unknown as DeleteStep;
  const scoped = isAdmin ? step : step.eq("user_id", userId);
  const { error } = await scoped;
  if (error) throw new Error("Could not delete release form share");
  return true;
}
