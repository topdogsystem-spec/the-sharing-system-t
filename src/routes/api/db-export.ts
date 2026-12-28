// Database export download — super admin only.
//
// GET /api/db-export?file=RESTORE_ALL.sql
//   Authorization: Bearer <the signed-in member's access token>
//
// This is a raw HTTP route (not a server function) because the browser needs a
// real file download: Content-Disposition: attachment.
//
// Every caller is verified inside the handler. The dump holds every member's
// name, email and phone number, so nothing in it is ever served anonymously —
// the token must belong to a live session whose user is a super admin, and only
// the eight whitelisted file names in db-export-files.ts can be read.

import { createFileRoute } from "@tanstack/react-router";
import {
  readExportFile,
  verifySuperAdminRequest,
} from "@/lib/db-export.server";

const unauthorized = () =>
  new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });

export const Route = createFileRoute("/api/db-export")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const userId = await verifySuperAdminRequest(request);
        // Answer 404 rather than 403 so the endpoint does not advertise that a
        // dump exists to anyone probing it.
        if (!userId) return unauthorized();

        const name = new URL(request.url).searchParams.get("file") ?? "";
        const file = await readExportFile(name);
        if (!file) return unauthorized();

        return new Response(file.body, {
          status: 200,
          headers: {
            "content-type": file.contentType,
            "content-disposition": `attachment; filename="${name}"`,
            // Session-dependent: never let a shared cache keep this.
            "cache-control": "private, no-store",
          },
        });
      },
    },
  },
});
