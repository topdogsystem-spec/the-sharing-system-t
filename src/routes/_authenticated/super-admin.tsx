import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowLeft, Crown } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteHeader";
import { SuperAdminVideoLinks } from "@/components/admin/SuperAdminVideoLinks";
import { ContactManager } from "@/components/admin/ContactManager";
import { DatabaseExportCard } from "@/components/admin/DatabaseExportCard";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Owner-only workspace. The route is gated here for the UI, and every server
// function it calls re-checks the super_admin role — the RPC endpoint is the
// real security boundary.
export const Route = createFileRoute("/_authenticated/super-admin")({
  ssr: false,
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });

    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    const roles = (data ?? []).map((row) => row.role);
    if (!roles.includes("super_admin")) throw redirect({ to: "/" });

    return { user };
  },
  head: () => ({
    meta: [
      { title: "Super Admin — The Sharing System" },
      {
        name: "description",
        content:
          "Owner-only workspace for managing the video library and its page links.",
      },
      {
        property: "og:title",
        content: "Super Admin — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Owner-only workspace for managing the video library and its page links.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SuperAdminPage,
});

function SuperAdminPage() {
  return (
    <div className="min-h-screen bg-background font-sans">
      <SiteHeader />
      <main className="container mx-auto max-w-6xl px-4 pb-16 pt-24">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-tight">
                Super Admin
              </h1>
              <p className="text-sm text-muted-foreground">
                Owner-only tools. This page will grow over time.
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to library
            </Link>
          </Button>
        </div>

        <Tabs defaultValue="contacts" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="contacts">Contact Manager</TabsTrigger>
            <TabsTrigger value="links">Video Page Links</TabsTrigger>
            <TabsTrigger value="export">Data Export</TabsTrigger>
          </TabsList>
          <TabsContent value="contacts">
            <ContactManager />
          </TabsContent>
          <TabsContent value="links">
            <SuperAdminVideoLinks />
          </TabsContent>
          <TabsContent value="export">
            <DatabaseExportCard />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
