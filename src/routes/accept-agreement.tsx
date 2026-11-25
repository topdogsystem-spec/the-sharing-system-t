import {
  createFileRoute,
  useNavigate,
  useSearch,
  Link,
} from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Share2,
  Loader2,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { trackAgreementAcceptance } from "@/lib/tracking";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/accept-agreement")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Responsible Sharing Agreement — The Sharing System" },
      {
        name: "description",
        content:
          "Review and accept the Responsible Sharing Agreement to access The Sharing System.",
      },
      {
        property: "og:title",
        content: "Responsible Sharing Agreement — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Review and accept the Responsible Sharing Agreement to access The Sharing System.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AcceptAgreementPage,
});

const AGREEMENT_VERSION = "2";

const AGREEMENT_POINTS: { title: string; body: string }[] = [
  {
    title: "1. Share Responsibly",
    body: "I will share videos and information respectfully, focusing on genuine interest and appropriate personal or business relationships.",
  },
  {
    title: "2. No Spamming",
    body: "I will not engage in unsolicited mass messaging, repetitive unwanted communications, indiscriminate promotional posting, or the use of purchased or harvested contact lists for unsolicited marketing.",
  },
  {
    title: "3. Respect Privacy and Permission",
    body: "I will respect individuals' privacy, obtain any legally required consent before sending marketing communications, and protect personal contact information.",
  },
  {
    title: "4. Follow Marketing Laws",
    body: "I will comply with applicable email, text messaging, telephone, and digital marketing laws, including CAN-SPAM and applicable consumer consent and opt-out requirements.",
  },
  {
    title: "5. Use Social Media Appropriately",
    body: "I will follow social media platform rules, respect group advertising restrictions, and disclose my relationship with Life's Abundance when required.",
  },
  {
    title: "6. Follow Up Respectfully",
    body: "I understand that thoughtful follow-up is an important part of sharing. I will honor requests to stop communicating and will not repeatedly contact individuals who have expressed disinterest.",
  },
  {
    title: "7. Use Approved Materials",
    body: "I will use approved Life's Abundance videos and messaging responsibly, without making unauthorized product, health, or income claims.",
  },
  {
    title: "8. Accept Individual Responsibility",
    body: "I understand that I am responsible for my own marketing practices and must comply with applicable laws and Life's Abundance policies. Access to The Sharing System does not authorize unsolicited or unlawful marketing activities.",
  },
  {
    title: "9. Compliance and Site Access",
    body: "I understand that failure to follow these guidelines may result in suspension or termination of my access to The Sharing System.",
  },
];

function AcceptAgreementPage() {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { view?: string } | undefined;
  const viewOnly = search?.view === "1";
  const [ready, setReady] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  // Ensure the visitor is signed in. If they already accepted this version
  // of the agreement, send them straight to the library — unless they opened
  // the page in read-only "view" mode (from the Documents page), in which
  // case we show the agreement without redirecting.
  useEffect(() => {
    if (viewOnly) {
      setReady(true);
      return;
    }
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) {
        setReady(true);
        return;
      }
      if (!user) {
        navigate({ to: "/auth" });
        return;
      }
      const { data } = await supabase
        .from("agreement_acceptances")
        .select("id")
        .eq("user_id", user.id)
        .eq("agreement_version", AGREEMENT_VERSION)
        .maybeSingle();
      if (!active) return;
      if (data) {
        navigate({ to: "/" });
        return;
      }
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [navigate, viewOnly]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading || !accepted) return;
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate({ to: "/auth" });
        return;
      }
      const { error } = await supabase.from("agreement_acceptances").insert({
        user_id: user.id,
        agreement_version: AGREEMENT_VERSION,
      });
      if (error) throw error;

      // Fire-and-forget CRM tracking of the acceptance so a workflow can
      // tag the contact. Email alone is enough to match the CRM contact;
      // names are included when available. This must fire on every
      // acceptance so the form registers in the workflow builder.
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name")
        .eq("id", user.id)
        .maybeSingle();
      if (user.email) {
        trackAgreementAcceptance({
          email: user.email,
          firstName: profile?.first_name ?? null,
          lastName: profile?.last_name ?? null,
          agreementVersion: AGREEMENT_VERSION,
        });
      }

      toast.success("Thank you — welcome to The Sharing System.");
      navigate({ to: "/" });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background font-sans">
      {/* Ambient brand backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, color-mix(in oklab, var(--primary) 18%, transparent), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -right-24 -z-10 h-96 w-96 rounded-full opacity-20 blur-3xl"
        style={{ background: "var(--primary)" }}
      />

      <div className="flex min-h-screen flex-col items-center px-4 py-12">
        <Link
          to="/"
          className="mb-8 flex items-center gap-2 transition-opacity hover:opacity-80"
          aria-label="The Sharing System home"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Share2 className="h-6 w-6 text-primary-foreground" />
          </div>
          <span className="font-heading text-2xl font-bold tracking-tight">
            The Sharing System
          </span>
        </Link>

        <Card className="w-full max-w-2xl border-border/60 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="font-heading text-2xl">
              Welcome to The Sharing System!
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              The Sharing System was created to make sharing Life's Abundance
              products and opportunities simple, personal, and professional.
            </p>
            <p className="text-sm text-muted-foreground">
              Before accessing our videos and sharing tools, please review and
              accept our Responsible Sharing Agreement.
            </p>
          </CardHeader>

          <CardContent>
            {!ready ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Loading…
              </div>
            ) : (
              <div className="space-y-6">
                <div className="rounded-xl border border-border bg-secondary/30 p-5">
                  <h2 className="mb-4 font-heading text-lg font-semibold">
                    Responsible Sharing Agreement
                  </h2>
                  <p className="mb-4 text-sm text-muted-foreground">
                    As an Independent Field Representative using The Sharing
                    System, I agree to the following:
                  </p>
                  <ol className="space-y-3">
                    {AGREEMENT_POINTS.map((point) => (
                      <li key={point.title} className="text-sm">
                        <p className="font-medium text-foreground">
                          {point.title}
                        </p>
                        <p className="text-muted-foreground">{point.body}</p>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-5 rounded-lg border border-primary/30 bg-primary/5 p-4">
                    <p className="font-heading text-sm font-semibold">
                      Our Guiding Principle
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Share to inform, not to intrude. Build relationships,
                      respect boundaries, and let genuine interest lead the
                      conversation.
                    </p>
                  </div>
                </div>

                {viewOnly ? (
                  <div className="flex justify-center">
                    <Button asChild variant="outline">
                      <Link to="/documents">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to documents
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <label
                      htmlFor="agreement-accept"
                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-secondary/40 p-4 text-sm"
                    >
                      <Checkbox
                        id="agreement-accept"
                        checked={accepted}
                        onCheckedChange={(v) => setAccepted(v === true)}
                        className="mt-0.5"
                      />
                      <span className="text-muted-foreground">
                        I have read and agree to the Responsible Sharing
                        Agreement. I understand that my electronic acceptance
                        constitutes my signature and agreement to follow these
                        guidelines.
                      </span>
                    </label>

                    <Button
                      type="submit"
                      disabled={!accepted || loading}
                      className="w-full font-semibold"
                    >
                      {loading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="mr-2 h-4 w-4" />
                      )}
                      I Agree & Continue
                    </Button>

                    <p className="text-center text-xs text-muted-foreground">
                      You must accept the agreement to access the video library
                      and sharing tools.
                    </p>
                  </form>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
