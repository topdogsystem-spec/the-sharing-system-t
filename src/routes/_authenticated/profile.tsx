import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Loader2,
  User,
  Phone,
  CheckCircle2,
  Mail,
  MailCheck,
  Pencil,
  ArrowLeft,
  LogOut,
  Link2,
  CreditCard,
  Sparkles,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SiteHeader } from "@/components/SiteHeader";
import { SharingHubNav } from "@/components/SharingHubNav";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { createPortalSession } from "@/lib/stripe-portal.functions";
import { UpgradeToPremium } from "@/components/UpgradeToPremium";
import { RecreditLinksButton } from "@/components/RecreditLinksButton";
import { useImpersonation } from "@/hooks/useImpersonation";

export const Route = createFileRoute("/_authenticated/profile")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My Profile — The Sharing System" },
      {
        name: "description",
        content: "Update your account information for The Sharing System.",
      },
      { property: "og:title", content: "My Profile — The Sharing System" },
      {
        property: "og:description",
        content: "Update your account information for The Sharing System.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const [ready, setReady] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [smsConsent, setSmsConsent] = useState(false);
  const [affiliateId, setAffiliateId] = useState("");
  const [loading, setLoading] = useState(false);

  // Email update flow state
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const navigate = useNavigate();
  const { active: impersonating } = useImpersonation();

  // Premium subscription state
  const {
    loading: subLoading,
    hasActiveSubscription,
    promotion,
  } = useSubscriptionStatus();
  const [portalLoading, setPortalLoading] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const getPortal = useServerFn(createPortalSession);

  const handleManageSubscription = async () => {
    if (portalLoading) return;
    setPortalLoading(true);
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const returnUrl = `${origin}/profile`;
      const result = await getPortal({ data: { returnUrl } });
      if ("error" in result) {
        toast.error(result.error);
      } else if (result.url) {
        window.location.href = result.url;
      }
    } catch {
      toast.error("Could not open the subscription manager. Please try again.");
    } finally {
      setPortalLoading(false);
    }
  };

  // Load the existing profile + auth email so the form is pre-filled.
  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active) return;
      if (user) {
        setEmail(user.email ?? "");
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
      }
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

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
        toast.error("Your session expired — please sign in again.");
        return;
      }
      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: normalizePhone(phone) || null,
        sms_consent: smsConsent,
        affiliate_id: affiliateId.trim() || null,
      });
      if (error) throw error;

      // Keep the CRM contact in sync with profile edits.
      trackSignup({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: user.email ?? "",
        phone: normalizePhone(phone),
        smsConsent,
      });

      toast.success("Profile updated.");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmailUpdate = async () => {
    if (emailLoading) return;
    const next = newEmail.trim();
    if (!next) {
      toast.error("Enter the new email address you'd like to use.");
      return;
    }
    if (next.toLowerCase() === email.toLowerCase()) {
      toast.error("That's already your email address.");
      return;
    }
    setEmailLoading(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ email: next });
      if (error) throw error;
      const updatedEmail = data?.user?.email ?? email;
      if (updatedEmail.toLowerCase() === next.toLowerCase()) {
        // Email change confirmations are off — the address updated immediately.
        setEmail(updatedEmail);
        setNewEmail("");
        setEditingEmail(false);
        toast.success("Your sign-in email has been updated.");
      } else {
        // A confirmation link was sent to the new address.
        setEmailSent(true);
        setEditingEmail(false);
        toast.success("Confirmation link sent — check your new email.");
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background font-sans">
      <SiteHeader />
      <SharingHubNav />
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

      <div className="flex min-h-screen flex-col items-center justify-center px-4 pt-12 pb-16">
        <Card
          className={`w-full border-border/60 shadow-xl transition-all duration-300 ${
            showUpgrade ? "max-w-4xl" : "max-w-md"
          }`}
        >
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="font-heading text-2xl">My profile</CardTitle>
            <CardDescription>
              Update your information anytime. Changes apply to your account
              right away.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {!ready ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Loading…
              </div>
            ) : (
              <div className="space-y-6">
                <Tabs defaultValue="info" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger
                      value="info"
                      className="data-[state=active]:bg-primary/15 data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                    >
                      Profile
                    </TabsTrigger>
                    <TabsTrigger
                      value="subscription"
                      className="data-[state=active]:bg-primary/15 data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                    >
                      Subscription
                    </TabsTrigger>
                  </TabsList>

                  {/* ── Profile information tab ───────────────────────── */}
                  <TabsContent value="info" className="space-y-4">
                    {impersonating && (
                      <div className="flex items-start gap-3 rounded-lg border border-border bg-secondary/60 p-3 text-sm text-secondary-foreground">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>
                          This account is being viewed by an admin. Profile
                          changes are locked so the member's details can't be
                          overwritten. Switch back to your own account to edit.
                        </span>
                      </div>
                    )}
                    <form
                      onSubmit={(e) => {
                        if (impersonating) {
                          e.preventDefault();
                          toast.error(
                            "Profile changes are locked while viewing as an admin.",
                          );
                          return;
                        }
                        handleSubmit(e);
                      }}
                      className="space-y-4"
                    >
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
                          <span className="text-muted-foreground">
                            (optional)
                          </span>
                        </Label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="phone"
                            type="tel"
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            onBlur={(e) =>
                              setPhone(formatPhone(e.target.value))
                            }
                            placeholder="555-123-4567"
                            className="pl-9"
                          />
                        </div>
                      </div>

                      <label
                        htmlFor="sms-consent"
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-secondary/40 p-3 text-sm text-muted-foreground"
                      >
                        <Checkbox
                          id="sms-consent"
                          checked={smsConsent}
                          onCheckedChange={(v) => setSmsConsent(v === true)}
                          className="mt-0.5"
                        />
                        <span>
                          I consent to receive text messages about future
                          enhancements and updates.
                        </span>
                      </label>

                      <div className="space-y-2">
                        <Label htmlFor="affiliate-id">
                          Life's Abundance rep ID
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
                            placeholder="10037947"
                            className="pl-9"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Your realname ID from Life's Abundance. It's added to
                          the Buy Now links on your shared video pages so you're
                          credited for purchases.
                        </p>
                        <RecreditLinksButton disabled={impersonating} />
                      </div>

                      <Button
                        type="submit"
                        disabled={loading || impersonating}
                        className="w-full font-semibold"
                      >
                        {loading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-2 h-4 w-4" />
                        )}
                        Save changes
                      </Button>
                    </form>

                    {/* Sign-in email — kept separate from the profile form
                         because changing it goes through a confirmation flow. */}
                    <div className="space-y-3 border-t border-border pt-4">
                      <div className="space-y-1">
                        <p className="text-sm font-medium">Sign-in email</p>
                        <p className="text-xs text-muted-foreground">
                          Your email is how you sign in. To change it, we'll
                          send a confirmation link to the new address — your
                          account, favorites, and profile stay intact.
                        </p>
                      </div>

                      {emailSent ? (
                        <div className="rounded-lg border border-border bg-secondary/60 p-3 text-sm text-secondary-foreground">
                          <div className="flex items-start gap-2">
                            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>
                              We sent a confirmation link to{" "}
                              <span className="font-medium">{newEmail}</span>.
                              Click the link in that email to confirm your new
                              sign-in address. Until then, keep signing in with
                              your current email.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailSent(false);
                              setNewEmail("");
                            }}
                            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            Use a different address
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="email"
                              type="email"
                              value={email}
                              readOnly
                              disabled
                              className="pl-9 cursor-not-allowed opacity-70"
                            />
                          </div>

                          {editingEmail ? (
                            <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3">
                              <div className="space-y-2">
                                <Label htmlFor="new-email">
                                  New email address
                                </Label>
                                <div className="relative">
                                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                  <Input
                                    id="new-email"
                                    type="email"
                                    required
                                    value={newEmail}
                                    onChange={(e) =>
                                      setNewEmail(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleSendEmailUpdate();
                                      }
                                    }}
                                    placeholder="you@example.com"
                                    className="pl-9"
                                    autoFocus
                                  />
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  onClick={handleSendEmailUpdate}
                                  disabled={emailLoading}
                                  className="flex-1"
                                >
                                  {emailLoading ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  ) : (
                                    <MailCheck className="mr-2 h-4 w-4" />
                                  )}
                                  Send confirmation link
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingEmail(false);
                                    setNewEmail("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingEmail(true)}
                              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Update email
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </TabsContent>

                  {/* ── Manage subscription tab ────────────────────────── */}
                  <TabsContent value="subscription" className="space-y-4">
                    {subLoading ? (
                      <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">
                          Loading your subscription…
                        </span>
                      </div>
                    ) : hasActiveSubscription ? (
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <p className="text-sm font-medium">
                              Sharing System Plus subscription
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            You're subscribed to Sharing System Plus. Manage
                            your subscription, update payment, or cancel anytime
                            through Stripe's secure portal.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full"
                          disabled={portalLoading}
                          onClick={handleManageSubscription}
                        >
                          {portalLoading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <CreditCard className="mr-2 h-4 w-4" />
                          )}
                          Manage subscription
                        </Button>
                      </div>
                    ) : promotion?.claimed && !promotion.purged ? (
                      <div className="space-y-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <p className="text-sm font-medium">
                              Free Share Plus — earned promotion
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            You earned {promotion.totalDays} days of Sharing
                            System Plus for free by watching every video in the
                            library.
                          </p>
                        </div>

                        {promotion.graceActive ? (
                          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                              <div className="space-y-1">
                                <p className="text-sm font-semibold text-destructive">
                                  Free period ended
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Your free {promotion.totalDays} days are up.
                                  You have{" "}
                                  <span className="font-semibold text-foreground">
                                    {promotion.graceDaysLeft}{" "}
                                    {promotion.graceDaysLeft === 1
                                      ? "day"
                                      : "days"}
                                  </span>{" "}
                                  left to upgrade before your free-period share
                                  stats are deleted.
                                </p>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-primary/30 bg-primary/10 p-3">
                            <div className="flex items-start gap-2">
                              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                              <div className="space-y-1">
                                <p className="text-sm font-semibold text-primary">
                                  {promotion.daysLeft}{" "}
                                  {promotion.daysLeft === 1 ? "day" : "days"}{" "}
                                  left
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Out of {promotion.totalDays} total days.
                                  Upgrade before the free period ends so you
                                  don't lose access to your stats and the
                                  Sharing Plus Link button.
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {showUpgrade ? (
                          <UpgradeToPremium />
                        ) : (
                          <Button
                            type="button"
                            className="w-full"
                            onClick={() => setShowUpgrade(true)}
                          >
                            <Sparkles className="mr-2 h-4 w-4" />
                            Upgrade to Share Plus
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-4 text-center">
                        <Sparkles className="mx-auto h-6 w-6 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          You don't have an active Sharing System Plus
                          subscription.
                        </p>
                        {showUpgrade ? (
                          <div className="pt-2">
                            <UpgradeToPremium />
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={() => setShowUpgrade(true)}
                          >
                            <Sparkles className="mr-2 h-4 w-4" />
                            Upgrade to Share Plus
                          </Button>
                        )}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>

                {/* Separate menu items — always visible below the tabs */}
                <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    asChild
                    className="flex-1 border-foreground/40 text-foreground hover:bg-foreground/10 hover:text-foreground"
                  >
                    <Link to="/">
                      <ArrowLeft className="mr-2 h-4 w-4" />
                      Back to video library
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSignOut}
                    className="flex-1 border-foreground/40 text-foreground hover:bg-foreground/10 hover:text-foreground"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign out
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
