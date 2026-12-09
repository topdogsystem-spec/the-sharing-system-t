import {
  createFileRoute,
  useSearch,
  Link,
  useNavigate,
} from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Loader2,
  ShieldCheck,
  ArrowRight,
  PenLine,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SignaturePad,
  type SignaturePadHandle,
} from "@/components/SignaturePad";
import { trackVideoRelease } from "@/lib/tracking";
import {
  markReleaseFormSigned,
  getReleaseFormShareStatusFn,
  recordDirectReleaseForm,
} from "@/lib/release-form-shares.functions";

export const Route = createFileRoute("/video-release")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    t: typeof search.t === "string" ? search.t : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Video Release Form — The Sharing System" },
      {
        name: "description",
        content:
          "Review and sign the Video Release Form to grant Life's Abundance permission to use your video testimonial.",
      },
      {
        property: "og:title",
        content: "Video Release Form — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Review and sign the Video Release Form to grant Life's Abundance permission to use your video testimonial.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VideoReleasePage,
});

const RELEASE_CLAUSES: string[] = [
  'I hereby grant to Life\'s Abundance, its affiliates, successors, and assigns (collectively, "Life\'s Abundance") the irrevocable, perpetual, worldwide right and permission to use, reproduce, edit, broadcast, distribute, and otherwise exploit, in whole or in part, the video recording, photograph(s), name, voice, likeness, and testimonial statements I provide (collectively, the "Materials").',
  "I authorize Life's Abundance to use the Materials for any lawful purpose, including but not limited to marketing, advertising, promotional, educational, and social media materials, in any medium now known or later developed, including websites, email, video platforms, and print.",
  "I represent and warrant that I am 18 years of age or older, that I have the full right and authority to grant the permissions set forth herein, that any statements I make are truthful and reflect my own honest experience, and that the Materials do not infringe the rights of any third party.",
  "I understand that I will not receive any compensation for the use of the Materials, and that Life's Abundance is not obligated to use the Materials. I release Life's Abundance from any claim relating to the Materials or this release.",
  "I agree that this electronic signature is the legal equivalent of my handwritten signature and that by signing below I acknowledge that I have read, understood, and agree to be bound by all of the terms of this Video Release Form.",
];

function VideoReleasePage() {
  const sigRef = useRef<SignaturePadHandle>(null);
  const { t: shareToken } = useSearch({ from: "/video-release" });
  const navigate = useNavigate();
  const recordSignature = useServerFn(markReleaseFormSigned);
  const recordDirect = useServerFn(recordDirectReleaseForm);
  const checkStatus = useServerFn(getReleaseFormShareStatusFn);
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  // status: null = still checking, "open" = form available, "signed" = already
  // submitted (locked), "none" = no token / invalid token (open generic form).
  const [status, setStatus] = useState<"loading" | "open" | "signed" | "none">(
    shareToken ? "loading" : "none",
  );

  useEffect(() => {
    if (!shareToken) {
      setStatus("none");
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await checkStatus({ data: { token: shareToken } });
        if (active) setStatus(res.exists && res.signed ? "signed" : "open");
      } catch {
        if (active) setStatus("open");
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareToken]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      toast.error("Please fill in your name and email.");
      return;
    }
    if (!accepted) {
      toast.error("Please review and accept the release terms.");
      return;
    }
    const signature = sigRef.current?.getDataUrl();
    if (!signature) {
      toast.error("Please provide your signature in the box below.");
      return;
    }

    setLoading(true);
    try {
      trackVideoRelease({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        signatureDataUrl: signature,
      });
      if (shareToken) {
        // Arrived via a shared release-form link — mark that share row as
        // signed so the rep (and admins) can see it in their stats.
        try {
          await recordSignature({
            data: {
              token: shareToken,
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              email: email.trim(),
              signatureDataUrl: signature,
            },
          });
        } catch {
          // Non-blocking: the CRM event still fired. The share row may have
          // already been signed or the token may be invalid.
        }
      } else {
        // No share token — the member submitted directly (e.g. from the
        // Submit Video or Documents page). Persist a signed row to the
        // database so admins have a record; without this the submission was
        // lost (only a CRM event fired while a false success toast showed).
        await recordDirect({
          data: {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            email: email.trim(),
            signatureDataUrl: signature,
          },
        });
      }
      toast.success("Thank you — your Video Release Form has been submitted.");
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setAccepted(false);
      sigRef.current?.clear();
      if (shareToken) {
        // Arrived via a shared release-form link — lock the form so it
        // cannot be submitted again.
        setStatus("signed");
      } else {
        // Submitted directly (e.g. from the Submit Video page). Send the
        // member back there so they can complete their video submission.
        navigate({ to: "/submit-video" });
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Something went wrong submitting the form.",
      );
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
            <PenLine className="h-6 w-6 text-primary-foreground" />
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
              Video Release Form
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Please review the terms below and sign to grant Life's Abundance
              permission to use your video testimonial.
            </p>
          </CardHeader>

          <CardContent>
            {status === "loading" ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : status === "signed" ? (
              <div className="flex flex-col items-center gap-4 py-8 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                  <CheckCircle2 className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="font-heading text-lg font-semibold">
                    This release form has already been submitted
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Thank you — your signed Video Release Form was received. A
                    new link must be generated and sent to you before this form
                    can be filled out again.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Release terms */}
                <div className="rounded-xl border border-border bg-secondary/30 p-5">
                  <h2 className="mb-4 font-heading text-lg font-semibold">
                    Video Release Agreement
                  </h2>
                  <ol className="space-y-3">
                    {RELEASE_CLAUSES.map((clause, i) => (
                      <li key={i} className="text-sm">
                        <p className="text-muted-foreground">{clause}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Contact info */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="vr-first">First name</Label>
                    <Input
                      id="vr-first"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      autoComplete="given-name"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vr-last">Last name</Label>
                    <Input
                      id="vr-last"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      autoComplete="family-name"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vr-email">Email</Label>
                    <Input
                      id="vr-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vr-phone">Phone (optional)</Label>
                    <Input
                      id="vr-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="tel"
                    />
                  </div>
                </div>

                {/* Signature */}
                <div className="space-y-1.5">
                  <Label>Signature</Label>
                  <SignaturePad ref={sigRef} />
                </div>

                {/* Acceptance checkbox */}
                <label
                  htmlFor="vr-accept"
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-secondary/40 p-4 text-sm"
                >
                  <Checkbox
                    id="vr-accept"
                    checked={accepted}
                    onCheckedChange={(v) => setAccepted(v === true)}
                    className="mt-0.5"
                  />
                  <span className="text-muted-foreground">
                    I have read and agree to the Video Release Agreement above.
                    I understand that my electronic signature constitutes my
                    legal signature and consent to be bound by these terms.
                  </span>
                </label>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full font-semibold"
                >
                  {loading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="mr-2 h-4 w-4" />
                  )}
                  Submit Signed Release
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Your signed release is sent securely to Life's Abundance.
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
