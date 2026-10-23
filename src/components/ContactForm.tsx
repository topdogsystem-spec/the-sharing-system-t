import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CheckCircle2 } from "lucide-react";

type StandardTrackingFieldKey = string;
type RegisteredCustomFieldId = string;
type TrackingCustomField = { value?: unknown; label: string };
type TrackingFileField = { file?: File; label: string };
type TrackingImageDataField = { dataUrl?: string; label: string };

const postTrackingEvent = (
  trackingPayload: Record<string, unknown> & {
    formData: Record<StandardTrackingFieldKey, unknown>;
    formLabels: Record<StandardTrackingFieldKey, string>;
  },
  options: {
    customFields?: Record<RegisteredCustomFieldId, TrackingCustomField>;
    fileFields?: Record<RegisteredCustomFieldId, TrackingFileField>;
    imageDataFields?: Record<RegisteredCustomFieldId, TrackingImageDataField>;
  } = {},
) => {
  const { customFields = {}, fileFields = {}, imageDataFields = {} } = options;
  const eventPayload = {
    ...trackingPayload,
    formData: { ...trackingPayload.formData },
    formLabels: { ...trackingPayload.formLabels },
  };
  const body = new FormData();

  for (const [key, field] of Object.entries(customFields)) {
    if (field.value === undefined) continue;
    eventPayload.formData[key] = field.value;
    eventPayload.formLabels[key] = field.label;
  }

  for (const [key, field] of Object.entries(imageDataFields)) {
    const dataUrl = field.dataUrl;
    if (!dataUrl) continue;
    if (!dataUrl.startsWith("data:image/")) {
      throw new Error("Image data field must be a data:image/* base64 string");
    }
    eventPayload.formData[key] = dataUrl;
    eventPayload.formLabels[key] = field.label;
  }

  for (const [key, field] of Object.entries(fileFields)) {
    const file = field.file;
    if (!file) continue;
    if (file.size > 50 * 1024 * 1024) {
      throw new Error("File must be 50 MB or smaller");
    }
    eventPayload.formData[key] = {
      filename: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
    };
    eventPayload.formLabels[key] = field.label;
    body.append(key, file, file.name);
  }

  for (const key of Object.keys(eventPayload.formData)) {
    eventPayload.formLabels[key] ||= key;
  }

  body.append("event", JSON.stringify(eventPayload));

  fetch("https://backend.leadconnectorhq.com/external-tracking/events", {
    method: "POST",
    headers: {
      version: "2021-07-28",
    },
    body,
  }).catch(() => {});
};

export const ContactForm = () => {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const firstName = formData.get("firstName") as string;
    const lastName = formData.get("lastName") as string;
    const email = formData.get("email") as string;
    const phone = formData.get("phone") as string;
    const experienceType = formData.get("experienceType") as string;
    const whichProduct = formData.get("whichProduct") as string;

    const trackingPayload = {
      type: "external_form_submission",
      timestamp: Date.now(),
      formId: "Share Your Experience Form",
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
      trackingId: "tk_58fb13c567354469b3797cd7e9e0565f",
      locationId: "bUhW13v4CB000bagip1s",
      sessionId: crypto.randomUUID(),
      properties: {
        deviceType: /Mobile|Android|iPhone/i.test(navigator.userAgent)
          ? "mobile"
          : "desktop",
      },
    };

    postTrackingEvent(trackingPayload, {
      customFields: {
        YxTjkAprC6EclsrbeyjF: {
          value:
            experienceType === "product"
              ? "Product Experience"
              : "Opportunity Experience",
          label: "Experience Type",
        },
        sWk92a1YCVw2k3VmNmtQ: {
          value: whichProduct || "",
          label: "Which Product?",
        },
        xdcjhpuEN6eFhZWW8yCn: { value: "Testimonial", label: "Tag" },
      },
    });

    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-8 h-8 text-primary" />
        </div>
        <p className="text-lg font-medium text-foreground leading-relaxed">
          Thank you for willingness to share your experience. We will contact
          you right away. Please review the release form and compliance
          documents before making your video. We can't wait to see it.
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
            className="border-slate-300"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            name="lastName"
            required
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
          className="border-slate-300"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input
          id="phone"
          type="tel"
          name="phone"
          required
          className="border-slate-300"
        />
      </div>
      <div className="space-y-3 pt-2">
        <Label>What would you like to share?</Label>
        <RadioGroup defaultValue="product" name="experienceType">
          <div className="flex items-center space-x-2">
            <RadioGroupItem
              value="product"
              id="product"
              className="border-slate-300"
            />
            <Label htmlFor="product" className="font-normal">
              Product Experience
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem
              value="opportunity"
              id="opportunity"
              className="border-slate-300"
            />
            <Label htmlFor="opportunity" className="font-normal">
              Opportunity Experience
            </Label>
          </div>
        </RadioGroup>
      </div>
      <div className="space-y-2 pt-2">
        <Label htmlFor="whichProduct">
          Which Product?{" "}
          <span className="text-muted-foreground font-normal">(Optional)</span>
        </Label>
        <Input
          id="whichProduct"
          name="whichProduct"
          className="border-slate-300"
        />
      </div>
      <Button type="submit" className="w-full mt-4">
        Submit
      </Button>
    </form>
  );
};
