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

const MAX_COMMENTS = 500;

export const ContactForm = () => {
  const [submitted, setSubmitted] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [comments, setComments] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const createTicket = useServerFn(createSupportTicket);

  // Pre-populate the contact fields with the signed-in user's profile.
  useEffect(() => {
    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!active || !user) return;
      setCurrentUserId(user.id);
      setEmail(user.email ?? "");
      const { data } = await supabase
        .from("profiles")
        .select("first_name, last_name, phone")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      if (data) {
        setFirstName(data.first_name ?? "");
        setLastName(data.last_name ?? "");
        setPhone(data.phone ?? "");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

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
    if (currentUserId && comments.trim()) {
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
          Thank you for reaching out. We'll reply in the Messages menu item at
          the top of the page — look for a notification badge there.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 py-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="firstName">First Name</Label>
          <Input
            id="firstName"
            name="firstName"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="border-slate-300"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            name="lastName"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="border-slate-300"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          name="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="border-slate-300"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">
          Phone{" "}
          <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        <Input
          id="phone"
          type="tel"
          name="phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="border-slate-300"
        />
      </div>
      <div className="space-y-2">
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
