import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { reportVibeError } from "@/lib/vibe-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { trackSignIn } from "@/lib/analytics-tracking";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import NotFound from "../pages/NotFound";
import appCss from "../styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Next Level App" },
        { name: "description", content: "The Sharing System" },
        { property: "og:title", content: "Next Level App" },
        { property: "og:description", content: "The Sharing System" },
        { property: "og:type", content: "website" },
        { property: "og:image", content: "" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: "@Vibe" },
        { name: "twitter:image", content: "" },
        { name: "twitter:title", content: "Next Level App" },
        { name: "twitter:description", content: "The Sharing System" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "apple-touch-icon", href: "/favicon.svg" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossOrigin: "anonymous",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Sora:wght@400;500;600;700;800&display=swap",
        },
      ],
    }),
    shellComponent: RootShell,
    component: RootComponent,
    notFoundComponent: NotFound,
    errorComponent: RootErrorComponent,
  },
);

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event !== "SIGNED_IN" &&
        event !== "SIGNED_OUT" &&
        event !== "USER_UPDATED"
      ) {
        return;
      }
      // Record a sign-in event for analytics (returning-member tracking).
      // Supabase fires SIGNED_IN on every page load and background token
      // refresh, not just genuine credential sign-ins, so we guard with a
      // per-browser-session flag: only the first SIGNED_IN of a session is
      // recorded. Closing the tab/browser or signing out clears the flag,
      // so a genuine return visit is still counted.
      if (event === "SIGNED_IN" && session?.user?.id) {
        const flagKey = `tss:signed-in:${session.user.id}`;
        if (!sessionStorage.getItem(flagKey)) {
          sessionStorage.setItem(flagKey, "1");
          void trackSignIn(session.user.id);
        }
      }
      if (event === "SIGNED_OUT" && session?.user?.id) {
        sessionStorage.removeItem(`tss:signed-in:${session.user.id}`);
        // Clear the welcome-back banner flag so it shows again on next sign-in.
        sessionStorage.removeItem("tss-welcomeback-shown");
      }
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <ImpersonationBanner />
        <Outlet />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function RootErrorComponent({
  error,
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  const router = useRouter();
  const reportableError =
    error instanceof Error
      ? error
      : new Error("An unknown route error occurred");

  useEffect(() => {
    console.error(reportableError);
    void reportVibeError(reportableError, {
      boundary: "tanstack_root_error_component",
    });
  }, [reportableError]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <section className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-lg">
        <p className="mb-3 text-sm font-medium text-muted-foreground">
          Something went wrong
        </p>
        <h1 className="mb-3 text-3xl font-bold">This page didn&apos;t load</h1>
        <p className="mb-6 text-muted-foreground">
          Please try again. If the problem continues, return to the home page.
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground transition-opacity hover:opacity-90"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </button>
          <Link
            to="/"
            className="rounded-md border border-border px-4 py-2 font-medium text-foreground transition-colors hover:bg-muted"
          >
            Go home
          </Link>
        </div>
      </section>
    </main>
  );
}
