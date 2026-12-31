// Super-admin download panel for the verified database export.
//
// The files live in a private bucket; /api/db-export serves them only to a
// signed-in super admin, so every download here attaches the member's access
// token. Nothing about the dump is public.

import { useState } from "react";
import { Database, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EXPORT_FILES, formatExportBytes } from "@/lib/db-export-files";

export function DatabaseExportCard() {
  const [busy, setBusy] = useState<string | null>(null);

  const download = async (name: string) => {
    if (busy) return;
    setBusy(name);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        toast.error("Your session has ended — please sign in again.");
        return;
      }

      const res = await fetch(
        `/api/db-export?file=${encodeURIComponent(name)}`,
        {
          headers: { authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) throw new Error(`Download failed (${res.status})`);

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`${name} downloaded.`);
    } catch {
      toast.error("Could not download that file. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Database className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <CardTitle className="font-heading text-lg">
              Database export
            </CardTitle>
            <CardDescription>
              A verified copy of the whole database, taken December 28, 2026.
              Download any file here, or use More → Download Codebase for the
              entire project.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {EXPORT_FILES.map((file) => (
          <div
            key={file.name}
            className="flex flex-col gap-2 rounded-lg border border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {file.title}{" "}
                <span className="font-mono text-xs text-muted-foreground">
                  {file.name} · {formatExportBytes(file.bytes)}
                </span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {file.hint}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={busy !== null}
              onClick={() => download(file.name)}
            >
              {busy === file.name ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Download
            </Button>
          </div>
        ))}
        <p className="pt-2 text-xs text-muted-foreground">
          Passwords and uploaded files are not in these exports — see the
          restore playbook for the two steps that are done by hand. Member phone
          numbers are stored in the profiles table, not in the accounts file:
          read them in the member spreadsheet.
        </p>
      </CardContent>
    </Card>
  );
}
