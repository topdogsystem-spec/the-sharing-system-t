// Early-access gate for the Pages library content — the calculator and the
// blog articles. Only admins and the members granted the contributor role can
// open them; everyone else (including Sharing Plus members) sees the
// restricted notice. The Pages library on the home page uses the same rule
// (`canSharePages`), so the cards and the pages behind them agree.

import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { canSharePages } from "@/lib/page-share-access";

export function PagesEarlyAccessGate({
  children,
  message,
  allow = false,
}: {
  children: ReactNode;
  /** Shown to anyone outside the early-access group. */
  message: string;
  /**
   * True when the visitor arrived on a link that is allowed through without
   * the role — a printed feeding plan's restore code, for instance.
   */
  allow?: boolean;
}) {
  const { isAdmin, isContributor, loaded } = useIsAdmin();

  if (allow) return <>{children}</>;

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!canSharePages({ isAdmin, isContributor })) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <ShieldAlert className="h-12 w-12 text-destructive" />
        <h1 className="font-heading text-2xl font-bold">Access restricted</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to video library
          </Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
