import { createFileRoute, Link } from "@tanstack/react-router";
import {
  FileText,
  ArrowLeft,
  Download,
  Shield,
  Smartphone,
} from "lucide-react";

import { SiteHeader } from "@/components/SiteHeader";
import { SharingHubNav } from "@/components/SharingHubNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReleaseFormsCard } from "@/components/ReleaseFormsCard";

export const Route = createFileRoute("/_authenticated/documents")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Documents — The Sharing System" },
      {
        name: "description",
        content:
          "Important documents and resources for The Sharing System members.",
      },
      {
        property: "og:title",
        content: "Documents — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Important documents and resources for The Sharing System members.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocumentsPage,
});

function DocumentsPage() {
  return (
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <SharingHubNav />

      <main className="container mx-auto max-w-5xl px-4 pb-20 pt-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">Documents</h1>
            <p className="text-sm text-muted-foreground">
              Important documents and resources for your account.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="border-border/60">
            <CardHeader>
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <CardTitle className="font-heading text-lg">
                Responsible Sharing Agreement
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                The guidelines for sharing videos responsibly within the system.
              </p>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm">
                <Link to="/accept-agreement" search={{ view: "1" }}>
                  <Download className="mr-2 h-4 w-4" />
                  View agreement
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Compliance Guides */}
          <Card className="border-border/60">
            <CardHeader>
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                <Shield className="h-5 w-5" />
              </div>
              <CardTitle className="font-heading text-lg">
                Compliance Guides
              </CardTitle>
              <div className="text-sm text-muted-foreground pt-2">
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <a
                      href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/da972237-98cc-43d9-97f6-f1e6987c60cb.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      Product Guidelines
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/198f7c38-1255-4d75-bbf8-650668419aed.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      Opportunity Guidelines
                    </a>
                  </li>
                </ul>
              </div>
            </CardHeader>
          </Card>

          {/* Release Forms */}
          <ReleaseFormsCard />

          {/* System Overview */}
          <Card className="border-border/60">
            <CardHeader>
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <Smartphone className="h-5 w-5" />
              </div>
              <CardTitle className="font-heading text-lg">
                System Overview
              </CardTitle>
              <div className="text-sm text-muted-foreground pt-2">
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <a
                      href="https://storage.googleapis.com/msgsndr/t98o5EUsVoAcuQFdUFRq/media/5733d6eb-48ec-46ab-bf89-e9391dbcd4f9.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      System Overview
                    </a>
                  </li>
                </ul>
              </div>
            </CardHeader>
          </Card>

          <Card className="border-dashed border-border/60 bg-secondary/30">
            <CardHeader>
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <FileText className="h-5 w-5" />
              </div>
              <CardTitle className="font-heading text-lg text-muted-foreground">
                More documents coming soon
              </CardTitle>
              <p className="text-sm text-muted-foreground/70">
                Additional resources and downloadable documents will be added
                here as they become available.
              </p>
            </CardHeader>
          </Card>
        </div>

        <div className="mt-12 flex justify-center">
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
