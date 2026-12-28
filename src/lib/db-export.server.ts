// Server-only: the two things /api/db-export needs — who is calling, and the
// bytes of the file they asked for.
//
// The "db-exports" bucket is private, so the file can only be read here with
// the service-role client, and only after the caller has been verified as a
// signed-in super admin.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isExportFile } from "./db-export-files";

const BUCKET = "db-exports";

/**
 * Check the request's bearer token belongs to a live session whose user holds
 * the super_admin role. Returns the user id, or null when the caller is not
 * allowed to read the dump.
 */
export async function verifySuperAdminRequest(
  request: Request,
): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;

  const { data: isSuperAdmin, error: roleError } = await supabaseAdmin.rpc(
    "has_role",
    { _user_id: data.user.id, _role: "super_admin" },
  );
  if (roleError || !isSuperAdmin) return null;

  return data.user.id;
}

export type ExportDownload = {
  body: string;
  contentType: string;
};

/**
 * Read one whitelisted export file. Returns null when the name is not in the
 * whitelist or the object is missing, so the caller can answer 404.
 */
export async function readExportFile(
  name: string,
): Promise<ExportDownload | null> {
  if (!isExportFile(name)) return null;

  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .download(name);
  if (error || !data) return null;

  const contentType = name.endsWith(".csv")
    ? "text/csv; charset=utf-8"
    : name.endsWith(".md")
      ? "text/plain; charset=utf-8"
      : "application/sql; charset=utf-8";

  return { body: await data.text(), contentType };
}
