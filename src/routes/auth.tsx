import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Share2,
  Lock,
  Mail,
  UserPlus,
  LogIn,
  Loader2,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft,
  User,
  Phone,
  Link2,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { supabase } from "@/integrations/supabase/client";
import { trackSignup } from "@/lib/tracking";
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

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign In — The Sharing System" },
      {
        name: "description",
        content:
          "Create a free account or sign in to access The Sharing System video library.",
      },
      { property: "og:title", content: "Sign In — The Sharing System" },
      {
        property: "og:description",
        content:
          "Create a free account or sign in to access The Sharing System video library.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

// Turns the backend's raw auth error into a sentence a member can act on.
function describeAuthError(message: string, code?: string): string {
  const text = message.toLowerCase();
  if (code === "user_banned" || text.includes("banned")) {
    return "This account has been deactivated. Please contact support to restore access.";
  }
  if (
    code === "user_already_exists" ||
    text.includes("already registered") ||
    text.includes("already exists")
  ) {
    return "An account already exists for that email. Sign in instead, or use “Forgot password?” to reset it.";
  }
  if (
    code === "weak_password" ||
    text.includes("easy to guess") ||
    text.includes("pwned") ||
    text.includes("breach") ||
    text.includes("weak password")
  ) {
    return "That password is too easy to guess — it has appeared in a known data breach. Please choose a different, stronger password.";
  }
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    text.includes("rate limit") ||
    text.includes("too many requests")
  ) {
    return "Too many attempts in a short time. Please wait a few minutes, then try again.";
  }
  if (
    text.includes("signups not allowed") ||
    text.includes("signup is disabled")
  ) {
    return "New sign-ups are temporarily unavailable. Please contact support.";
  }
  if (
    text.includes("invalid email") ||
    text.includes("unable to validate email")
  ) {
    return "That email address doesn't look valid. Please double-check it and try again.";
  }
  if (text.includes("should contain at least one character of each")) {
    return "Your password needs at least one uppercase letter, one lowercase letter, and one number.";
  }
  if (
    text.includes("password should be at least") ||
    text.includes("password must")
  ) {
    return "Your password is too short — please use at least 8 characters.";
  }
  if (text.includes("failed to fetch") || text.includes("network")) {
    return "We couldn't reach the server. Please check your connection and try again.";
  }
  return message;
}

// Records the exact backend error so a member's "I got an error" report can be
// diagnosed instead of guessed at. Never blocks their retry.
async function logSignupFailure(details: {
  email: string;
  message: string;
  code?: string;
  status?: number;
}) {
  try {
    await supabase.from("signup_failures").insert({
      email: details.email.trim() || null,
      error_message: details.message.slice(0, 500),
      error_code: details.code ?? null,
      error_status: details.status ?? null,
      user_agent:
        typeof navigator === "undefined"
          ? null
          : navigator.userAgent.slice(0, 300),
    });
  } catch {
    // Diagnostics must never get in the way of signing up.
  }
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [smsConsent, setSmsConsent] = useState(false);
  const [affiliateId, setAffiliateId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  // Spam protection: honeypot + timing
  const [honeypot, setHoneypot] = useState("");
  const [renderedAt] = useState(() => Date.now());
  // Shown when the account exists but has been deactivated by an admin. The
  // raw backend error ("User is banned") is never surfaced to the member.
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // If a session already exists, skip the auth page.
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/" });
    });
  }, [navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setAuthNotice(null);
    // Spam protection. Each signal is soft on its own: a password manager can
    // autofill the hidden honeypot, and a member pasting a saved password can
    // submit in under 1.5 seconds. Blocking on either one alone locked real
    // members out of sign-up with a generic error, so only a submission that
    // trips BOTH is treated as a bot.
    const honeypotFilled = honeypot.trim() !== "";
    const submittedTooFast = Date.now() - renderedAt < 1500;
    if (honeypotFilled && submittedTooFast) {
      toast.error(
        "We couldn't submit the form. Please refresh the page and try again.",
      );
      return;
    }
    setLoading(true);

    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setResetSent(true);
        toast.success("Reset link sent — check your email.");
      } else if (mode === "signup") {
        if (!firstName.trim() || !lastName.trim()) {
          throw new Error("Please enter your first and last name.");
        }
        if (!phone.trim()) {
          throw new Error("Please enter your phone number.");
        }
        // Check the password policy here so the member gets a clear message
        // instead of the backend's "Password should contain at least one
        // character of each: abcdefghijklmnopqrstuvwxyz, ..." text.
        if (password.length < 8) {
          throw new Error(
            "Please choose a password with at least 8 characters.",
          );
        }
        if (
          !/[a-z]/.test(password) ||
          !/[A-Z]/.test(password) ||
          !/[0-9]/.test(password)
        ) {
          throw new Error(
            "Your password needs at least one uppercase letter, one lowercase letter, and one number.",
          );
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;

        // If email confirmation is required, signUp returns a user but no
        // session. Say so plainly instead of bouncing them back to sign-in.
        if (!data.session) {
          toast.success(
            "Account created — check your email to confirm it, then sign in.",
          );
          setMode("signin");
          return;
        }

        // Fire-and-forget CRM tracking of the registration — fire it
        // immediately after the account is created so it always reaches the
        // CRM, even if the profile insert below fails and redirects.
        trackSignup({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email,
          phone: phone.trim(),
          smsConsent,
          affiliateId: affiliateId.trim(),
        });

        // Create the profile row for the new user.
        const userId = data.user?.id;
        if (userId) {
          const { error: profileError } = await supabase
            .from("profiles")
            .insert({
              id: userId,
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              phone: phone.trim() || null,
              sms_consent: smsConsent,
              affiliate_id: affiliateId.trim() || null,
            });
          if (profileError) {
            // Profile creation failed — surface it so the user knows, but the
            // account exists. They can complete it on the /complete-profile page.
            toast.error(
              "Account created, but we couldn't save your profile. You'll be asked to complete it next.",
            );
            navigate({ to: "/complete-profile" });
            return;
          }
        }
        toast.success("Welcome — your account is ready.");
        navigate({ to: "/" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast.success("Signed in.");
        navigate({ to: "/" });
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      const code = (err as { code?: string } | null)?.code;
      const status = (err as { status?: number } | null)?.status;
      // Show the reason inline as well as in a toast: a toast disappears
      // before a member can read it, which is why "I got an error" reports
      // were impossible to diagnose.
      const notice = describeAuthError(message, code);
      setAuthNotice(notice);
      toast.error(notice);
      if (mode === "signup") {
        void logSignupFailure({ email, message, code, status });
        // The most common sign-up failure is an account that already exists.
        // Put them on the sign-in form with their email already filled in.
        if (/already registered|already exists/i.test(message)) {
          setMode("signin");
        }
      }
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
          <span className="flex flex-col leading-tight">
            <span className="font-heading text-2xl font-bold tracking-tight">
              The Sharing System
            </span>
            <span className="text-[11px] text-muted-foreground">
              A Healthy Endeavors company
            </span>
          </span>
        </Link>

        <Card className="w-full max-w-md border-border/60 shadow-xl">
          <CardHeader className="space-y-3 text-center">
            {mode === "forgot" ? (
              <>
                <CardTitle className="font-heading text-2xl">
                  Reset your password
                </CardTitle>
                <CardDescription>
                  Enter your email and we&apos;ll send you a link to set a new
                  password.
                </CardDescription>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                  <button
                    type="button"
                    onClick={() => setMode("signin")}
                    className={cn(
                      "rounded-md py-2 text-sm font-medium transition-colors",
                      mode === "signin"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("signup")}
                    className={cn(
                      "rounded-md py-2 text-sm font-medium transition-colors",
                      mode === "signup"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Sign Up Free
                  </button>
                </div>
                <CardDescription>
                  {mode === "signin"
                    ? "Sign in to access the video library"
                    : "It's free — just tell us a bit about yourself."}
                </CardDescription>
              </>
            )}
          </CardHeader>

          <CardContent>
            {authNotice && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authNotice}</span>
              </div>
            )}
            {mode === "forgot" && resetSent ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-secondary/60 p-4 text-sm text-secondary-foreground">
                  We sent a password reset link to{" "}
                  <span className="font-medium">{email}</span>. Check your inbox
                  and follow the link to choose a new password.
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setResetSent(false);
                    setMode("signin");
                  }}
                >
                  Back to sign in
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Honeypot field — hidden from humans, bots fill it */}
                <div
                  aria-hidden
                  className="absolute -left-[9999px] -top-0 h-0 w-0 overflow-hidden"
                >
                  <label htmlFor="company-website">Website (leave blank)</label>
                  <input
                    id="company-website"
                    name="company-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>
                {mode === "signup" && (
                  <>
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
                      <Label htmlFor="phone">Phone</Label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="phone"
                          type="tel"
                          autoComplete="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="(555) 123-4567"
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
                          I agree to receive text messages from The Sharing
                          System (a Healthy Endeavors company) at this number
                          about account notices, updates, and member promotions.
                          Message frequency varies. Message and data rates may
                          apply. Reply STOP to cancel or HELP for help. Consent
                          is not a condition of membership or of any purchase.{" "}
                          <span className="text-muted-foreground">
                            (optional)
                          </span>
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
                        <span className="text-muted-foreground">
                          (optional)
                        </span>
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
                        Your realname ID from Life's Abundance. It's added to
                        the Buy Now links on your shared video pages so you're
                        credited for purchases. You can add it later in your
                        profile.
                      </p>
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="pl-9"
                    />
                  </div>
                </div>

                {mode !== "forgot" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      <button
                        type="button"
                        onClick={() => setMode("forgot")}
                        className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={
                          mode === "signin"
                            ? "current-password"
                            : "new-password"
                        }
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="pl-9 pr-10"
                      />
                      <button
                        type="button"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {mode === "signup" && (
                      <p className="text-xs text-muted-foreground">
                        Use at least 8 characters, including an uppercase
                        letter, a lowercase letter, and a number. Passwords that
                        appear in known data breaches are rejected.
                      </p>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full font-semibold"
                >
                  {loading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : mode === "forgot" ? (
                    <KeyRound className="mr-2 h-4 w-4" />
                  ) : mode === "signin" ? (
                    <LogIn className="mr-2 h-4 w-4" />
                  ) : (
                    <UserPlus className="mr-2 h-4 w-4" />
                  )}
                  {mode === "forgot"
                    ? "Send reset link"
                    : mode === "signin"
                      ? "Sign in"
                      : "Create account"}
                </Button>
              </form>
            )}

            {mode === "forgot" && !resetSent && (
              <div className="mt-6 text-center text-sm text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to sign in
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="mt-6 max-w-sm text-center text-xs text-muted-foreground">
          Free membership. Your information is used only to manage your access
          to the library. By continuing you agree to our{" "}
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
          , including how we use the phone number you provide for text messages.
        </p>
      </div>
    </div>
  );
}
