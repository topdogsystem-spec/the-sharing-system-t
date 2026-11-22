import { createFileRoute, Link } from "@tanstack/react-router";
import { Share2, ArrowLeft, GraduationCap, BookOpen } from "lucide-react";

import { SiteHeader } from "@/components/SiteHeader";
import { SharingHubNav } from "@/components/SharingHubNav";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/training")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Training — The Sharing System" },
      {
        name: "description",
        content:
          "Learn how to use The Sharing System: copy, paste, and share videos with confidence.",
      },
      {
        property: "og:title",
        content: "Training — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Learn how to use The Sharing System: copy, paste, and share videos with confidence.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrainingPage,
});

function TrainingPage() {
  return (
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <SharingHubNav />

      <main className="container mx-auto max-w-5xl px-4 pt-8 pb-20">
        {/* Page heading */}
        <div className="mb-12 text-center">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">
            Sharing Hub <span className="text-primary">Training</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
            Watch these short videos to get the most out of The Sharing System.
            More written guides are coming soon.
          </p>
        </div>

        {/* Video 1 — Copy. Paste. Send. */}
        <section className="mb-16">
          <h2 className="mb-6 font-heading text-2xl md:text-3xl font-bold text-center">
            Copy. Paste. <span className="text-primary">Send.</span>
          </h2>
          <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border bg-muted shadow-2xl aspect-video relative">
            <iframe
              className="absolute inset-0 h-full w-full"
              src="https://www.youtube.com/embed/XULghgQLD-g?rel=0"
              title="Copy. Paste. Send."
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </section>

        {/* Video 2 — Sharing System Training */}
        <section className="mb-16">
          <h2 className="mb-6 font-heading text-2xl md:text-3xl font-bold text-center">
            Sharing System <span className="text-primary">Training</span>
          </h2>
          <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border bg-muted shadow-2xl aspect-video relative">
            <iframe
              className="absolute inset-0 h-full w-full"
              src="https://www.youtube.com/embed/v78JTL5Utpo?rel=0"
              title="Sharing System Training"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </section>

        {/* Written guides — placeholder for future content */}
        <section className="mb-12">
          <h2 className="mb-6 font-heading text-2xl md:text-3xl font-bold text-center">
            Written <span className="text-primary">Guides</span>
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card className="border-dashed border-border/60 bg-secondary/30">
              <CardHeader>
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <BookOpen className="h-5 w-5" />
                </div>
                <CardTitle className="font-heading text-lg text-muted-foreground">
                  More guides coming soon
                </CardTitle>
                <p className="text-sm text-muted-foreground/70">
                  Step-by-step written tutorials will appear here as the system
                  grows.
                </p>
              </CardHeader>
            </Card>
          </div>
        </section>

        <div className="flex justify-center">
          <Button asChild variant="outline">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to video library
            </Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
