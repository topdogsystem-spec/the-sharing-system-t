import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Share2,
  Loader2,
  User,
  Phone,
  CheckCircle2,
  Link2,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { trackSignup } from "@/lib/tracking";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const Route = createFileRoute("/complete-profile")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Complete Your Profile — The Sharing System" },
      {
        name: "description",
        content:
          "Tell us a bit about yourself to finish setting up your account.",
      },
      {
        property: "og:title",
        content: "Complete Your Profile — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Tell us a bit about yourself to finish setting up your account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CompleteProfilePage,
});

function CompleteProfilePage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [smsConsent, setSmsConsent] = useState(false);
  const [affiliateId, setAffiliateId] = useState("");
  const [loading, setLoading] = useState(false);

  // Load any existing profile so the form is pre-filled for edits.
  useEffect(() => {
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
        .from("profiles")
        .select("first_name, last_name, phone, sms_consent, affiliate_id")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      if (data) {
        setFirstName(data.first_name ?? "");
        setLastName(data.last_name ?? "");
        setPhone(formatPhone(data.phone));
        setSmsConsent(data.sms_consent ?? false);
        setAffiliateId(data.affiliate_id ?? "");
      }
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("Please enter your first and last name.");
      return;
    }
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate({ to: "/auth" });
        return;
      }
      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: normalizePhone(phone) || null,
        sms_consent: smsConsent,
        affiliate_id: affiliateId.trim(),
      });
      if (error) throw error;
      // Fire-and-forget CRM tracking so profile completions also
      // create/update the contact in the CRM.
      trackSignup({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: user.email ?? "",
        phone: normalizePhone(phone),
        smsConsent,
        affiliateId: affiliateId.trim(),
      });
      toast.success("Profile saved.");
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

      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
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

        <Card className="w-full max-w-md border-border/60 shadow-xl">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="font-heading text-2xl">
              Complete your profile
            </CardTitle>
            <CardDescription>
              We just need a little info before you can access the video
              library.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {!ready ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Loading…
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="first-name">First name</Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="first-name"
                        type="text"
                        autoComplete="given-name"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Jane"
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="last-name">Last name</Label>
                    <Input
                      id="last-name"
                      type="text"
                      autoComplete="family-name"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Doe"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">
                    Phone{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={(e) => setPhone(formatPhone(e.target.value))}
                      placeholder="555-123-4567"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-secondary/40 p-3">
                  <label
                    htmlFor="sms-consent"
                    className="flex cursor-pointer items-start gap-3 text-sm text-muted-foreground"
                  >
                    <Checkbox
                      id="sms-consent"
                      checked={smsConsent}
                      onCheckedChange={(v) => setSmsConsent(v === true)}
                      className="mt-0.5"
                    />
                    <span>
                      I agree to receive text messages from The Sharing System
                      (a Healthy Endeavors company) at this number about account
                      notices, updates, and member promotions. Message frequency
                      varies. Message and data rates may apply. Reply STOP to
                      cancel or HELP for help. Consent is not a condition of
                      purchase.
                    </span>
                  </label>
                  <p className="mt-2 pl-7 text-xs text-muted-foreground">
                    See our{" "}
                    <Link
                      to="/terms"
                      className="font-medium text-primary underline-offset-2 hover:underline"
                    >
                      Terms &amp; Conditions
                    </Link>{" "}
                    and{" "}
                    <Link
                      to="/privacy"
                      className="font-medium text-primary underline-offset-2 hover:underline"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="affiliate-id">
                    Life's Abundance rep ID{" "}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <div className="relative">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="affiliate-id"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={affiliateId}
                      onChange={(e) =>
                        setAffiliateId(e.target.value.replace(/\s/g, ""))
                      }
                      placeholder="12345678"
                      className="pl-9"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Your realname ID from Life's Abundance. You can add this
                    later in your profile.
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full font-semibold"
                >
                  {loading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                  )}
                  Continue to library
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="mt-6 max-w-sm text-center text-xs text-muted-foreground">
          You need to complete your profile to access the video library.
        </p>
      </div>
    </div>
  );
}
