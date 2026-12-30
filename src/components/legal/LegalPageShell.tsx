// Shared shell for the public legal pages (Privacy Policy, Terms &
// Conditions). Public by design: these routes must be readable without an
// account, because app stores, payment providers, and SMS carriers require a
// publicly reachable policy that anyone can open from a plain link.

import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileText, Share2, ShieldCheck } from "lucide-react";

export type LegalTocItem = { id: string; label: string };

type LegalPageShellProps = {
  title: string;
  summary: string;
  effectiveDate: string;
  current: "privacy" | "terms";
  toc: LegalTocItem[];
  children: ReactNode;
};

export function LegalPageShell({
  title,
  summary,
  effectiveDate,
  current,
  toc,
  children,
}: LegalPageShellProps) {
  const other =
    current === "privacy"
      ? { to: "/terms" as const, label: "Terms & Conditions" }
      : { to: "/privacy" as const, label: "Privacy Policy" };

  return (
    <div className="min-h-screen bg-background font-sans">
      <header className="border-b border-border bg-card">
        <div className="container mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <Link
            to="/"
            className="flex items-center gap-2 transition-opacity hover:opacity-80"
            aria-label="The Sharing System home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <Share2 className="h-5 w-5 text-primary-foreground" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="whitespace-nowrap font-heading text-base font-bold tracking-tight sm:text-lg">
                The Sharing System
              </span>
              <span className="whitespace-nowrap text-[10px] font-medium text-muted-foreground">
                A Healthy Endeavors company
              </span>
            </span>
          </Link>
          <nav
            aria-label="Legal documents"
            className="flex items-center gap-1 text-xs font-medium sm:text-sm"
          >
            <Link
              to="/privacy"
              className={`rounded-full px-3 py-1.5 transition-colors ${
                current === "privacy"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Privacy
            </Link>
            <Link
              to="/terms"
              className={`rounded-full px-3 py-1.5 transition-colors ${
                current === "terms"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Terms
            </Link>
          </nav>
        </div>
      </header>

      <main className="container mx-auto max-w-5xl px-4 py-10">
        <div className="mb-8 max-w-3xl">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Effective {effectiveDate}
          </p>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {summary}
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <details className="rounded-xl border border-border bg-card p-4 lg:hidden">
              <summary className="cursor-pointer text-sm font-semibold">
                On this page
              </summary>
              <TocList toc={toc} className="mt-3" />
            </details>
            <nav
              aria-label="On this page"
              className="hidden rounded-xl border border-border bg-card p-4 lg:block"
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                On this page
              </p>
              <TocList toc={toc} />
            </nav>
          </aside>

          <article className="space-y-9 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            {children}

            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <p className="text-sm font-semibold">Related document</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Read our{" "}
                <Link
                  to={other.to}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  {other.label}
                </Link>{" "}
                for the rest of the rules that apply to your account.
              </p>
            </div>

            <div className="border-t border-border pt-5">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to The Sharing System
              </Link>
            </div>
          </article>
        </div>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="container mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row">
          <p className="flex flex-col gap-0.5">
            <span>
              &copy; {new Date().getFullYear()} The Sharing System. All rights
              reserved.
            </span>
            <span className="text-[10px]">A Healthy Endeavors company</span>
          </p>
          <nav aria-label="Legal" className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms &amp; Conditions
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function TocList({
  toc,
  className = "",
}: {
  toc: LegalTocItem[];
  className?: string;
}) {
  return (
    <ul className={`space-y-1.5 text-sm ${className}`}>
      {toc.map((item) => (
        <li key={item.id}>
          <a
            href={`#${item.id}`}
            className="block rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {item.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function LegalSection({
  id,
  heading,
  children,
}: {
  id: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="font-heading text-lg font-semibold tracking-tight sm:text-xl">
        {heading}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-primary/60">
      {children}
    </ul>
  );
}

export function LegalCallout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
        <FileText className="h-4 w-4 text-primary" />
        {title}
      </p>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </div>
  );
}
