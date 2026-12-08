import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { postTrackingEvent, getTrackingSessionId } from "@/lib/tracking";
import { useServerFn } from "@tanstack/react-start";
import { createSupportTicket } from "@/lib/support.functions";
import { normalizePhone } from "@/lib/phone";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SUPPORT_CATEGORIES } from "@/lib/support-shared";

const MAX_COMMENTS = 500;

export const ContactForm = ({
  defaultCategory = "general",
}: {
  defaultCategory?: string;
}) => {
  const [submitted, setSubmitted] = useState(false);
  const [subject, setSubject] = useState("");
  const [comments, setComments] = useState("");
  const [category, setCategory] = useState(defaultCategory);

  // Silently pull the signed-in user's profile data so it can be sent to
  // the CRM event and the support ticket without making the member re-type
  // their name, email, and phone. The form itself only asks for Subject +
  // Comments.
  const [profile, setProfile] = useState<{
    userId: string | null;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
  }>({ userId: null, email: "", firstName: "", lastName: "", phone: "" });
  const createTicket = useServerFn(createSupportTicket);

  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      const { data } = await supabase
        .from("profiles")
        .select("first_name, last_name, phone")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      setProfile({
        userId: user.id,
        email: user.email ?? "",
        firstName: data?.first_name ?? "",
        lastName: data?.last_name ?? "",
        phone: normalizePhone(data?.phone ?? "") || "",
      });
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comments.trim()) return;

    const { email, firstName, lastName, phone } = profile;

    const trackingPayload = {
      type: "external_form_submission",
      timestamp: Date.now(),
      // Stable slug for workflow Form filter (use formName for display renames)
      formId: "contact-us",
      formData: {
        first_name: firstName,
        last_name: lastName,
        email: email,
        phone: phone,
      },
      formLabels: {
        first_name: "First Name",
        last_name: "Last Name",
        email: "Email",
        phone: "Phone",
      },
      url: window.location.href,
      title: document.title,
      path: window.location.pathname,
      userAgent: navigator.userAgent,
      trackingId: "tk_342b82e676c44b8587fcd8b787130bb0",
      locationId: "t98o5EUsVoAcuQFdUFRq",
      projectId: "1792775932784238553",
      sessionId: getTrackingSessionId(),
      properties: {
        deviceType: /Mobile|Android|iPhone/i.test(navigator.userAgent)
          ? "mobile"
          : "desktop",
        source: "ai_studio",
        projectId: "1792775932784238553",
        formName: "Contact Us",
      },
    };

    postTrackingEvent(trackingPayload, {
      customFields: {
        "0APmWv2lgHMtlG6Nb1hj": {
          value: comments,
          label: "Comments",
        },
      },
    });

    // If the user is signed in, also create a support ticket so the question
    // lands in the admin Support portal for assignment and reply.
    if (profile.userId && comments.trim()) {
      try {
        await createTicket({
          data: {
            email,
            firstName,
            lastName,
            phone,
            subject:
              subject.trim() ||
              `${firstName} ${lastName}`.trim() ||
              "Contact Us",
            message: comments,
            category,
          },
        });
      } catch {
        // Non-blocking — the CRM event already fired.
      }
    }

    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8 text-primary" />
        </div>
        <p className="text-lg font-medium text-foreground leading-relaxed">
          Thank you for reaching out. You'll find our response using the
          Notifications button at the top of the page — You will see a
          notification icon there indicating we've responded. Happy Sharing!
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-4">
      <div className="space-y-2 pt-2">
        <Label htmlFor="category">Area of concern?</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger id="category" className="border-slate-300">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SUPPORT_CATEGORIES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2 pt-2">
        <Label htmlFor="subject">Subject</Label>
        <Input
          id="subject"
          name="subject"
          required
          maxLength={120}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Briefly describe your question or comment"
          className="border-slate-300"
        />
      </div>
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="comments">Comments</Label>
          <span className="text-xs text-muted-foreground tabular-nums">
            {comments.length}/{MAX_COMMENTS}
          </span>
        </div>
        <Textarea
          id="comments"
          name="comments"
          required
          maxLength={MAX_COMMENTS}
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          placeholder="Share your questions or comments…"
          className="border-slate-300 min-h-[100px] resize-y"
        />
      </div>
      <Button type="submit" className="w-full mt-4">
        Submit
      </Button>
    </form>
  );
};
