// Form tracking helper — fires a CRM tracking event for form submissions.
// Used by the sign-up form to capture member registrations.

type StandardTrackingFieldKey = string;
type RegisteredCustomFieldId = string;
type TrackingCustomField = { value?: unknown; label: string };
type TrackingFileField = { file?: File; label: string };
type TrackingImageDataField = { dataUrl?: string; label: string };

export const postTrackingEvent = (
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
  }).catch(() => {}); // Fire-and-forget — don't block form UX
};

// Reuse the published site's analytics session (set by /__vibe/analytics.js) so the
// submission joins the visit's page views; fall back to a fresh id when it is absent
// or unreadable (document.cookie throws in a sandboxed iframe).
export const getTrackingSessionId = () => {
  try {
    const sid = document.cookie.match(
      /(?:^|;\s*)__vibe_sid=([0-9a-f-]{36})(?:;|$)/,
    )?.[1];
    if (sid) return sid;
  } catch {}
  return crypto.randomUUID();
};

export type SignupTrackingInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  smsConsent: boolean;
  affiliateId?: string;
};

// Fires the CRM tracking event for a member sign-up. Fire-and-forget.
export const trackSignup = (input: SignupTrackingInput) => {
  const trackingPayload = {
    type: "external_form_submission",
    timestamp: Date.now(),
    // Stable slug for workflow Form filter (use formName for display renames)
    formId: "member-signup",
    formData: {
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone || undefined,
    },
    formLabels: {
      first_name: "First name",
      last_name: "Last name",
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
      formName: "Member Sign-Up",
    },
  };

  postTrackingEvent(trackingPayload, {
    customFields: {
      yXg1QnlVK9JVGh0BFKhy: {
        value: input.smsConsent
          ? "Yes, I consent to receive text messages about future enhancements and updates."
          : "",
        label: "SMS Consent",
      },
      zKwFpnUQBfwJsHIcQENZ: {
        value: input.affiliateId || undefined,
        label: "Life's Abundance Rep ID",
      },
    },
  });
};

// Fires a CRM tracking event when a member accepts the Responsible Sharing
// Agreement. The custom field "Responsible Sharing Agreement" is set to the
// accepted version so a workflow can tag the contact. Fire-and-forget.
export const trackAgreementAcceptance = (input: {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  agreementVersion: string;
}) => {
  const trackingPayload = {
    type: "external_form_submission",
    timestamp: Date.now(),
    formId: "agreement-acceptance",
    formData: {
      email: input.email,
      ...(input.firstName ? { first_name: input.firstName } : {}),
      ...(input.lastName ? { last_name: input.lastName } : {}),
    },
    formLabels: {
      email: "Email",
      ...(input.firstName ? { first_name: "First name" } : {}),
      ...(input.lastName ? { last_name: "Last name" } : {}),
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
      formName: "Responsible Sharing Agreement",
    },
  };

  postTrackingEvent(trackingPayload, {
    customFields: {
      K6Pq9RayerNFGXqW9kHG: {
        value: `Accepted v${input.agreementVersion}`,
        label: "Responsible Sharing Agreement",
      },
    },
  });
};

// Fires a CRM tracking event when a rep shares the Video Release Form with
// someone. Records the recipient name so a workflow can tag the contact.
// Fire-and-forget.
export const trackReleaseFormShared = (input: { recipientName?: string }) => {
  const trackingPayload = {
    type: "external_form_submission",
    timestamp: Date.now(),
    formId: "release-form-shared",
    formData: {},
    formLabels: {},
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
      formName: "Release Form Shared",
    },
  };

  postTrackingEvent(trackingPayload, {
    customFields: {
      Hy3RX0PyYFl5Qimq9HU4: {
        value: input.recipientName || undefined,
        label: "Release Form Recipient",
      },
    },
  });
};

// Fires a CRM tracking event when a member signs the Video Release Form.
// The signature image is sent as an image-data custom field; the acceptance
// is recorded as a checkbox custom field. Fire-and-forget.
export const trackVideoRelease = (input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  signatureDataUrl: string;
}) => {
  const trackingPayload = {
    type: "external_form_submission",
    timestamp: Date.now(),
    formId: "video-release-form",
    formData: {
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      ...(input.phone ? { phone: input.phone } : {}),
    },
    formLabels: {
      first_name: "First name",
      last_name: "Last name",
      email: "Email",
      ...(input.phone ? { phone: "Phone" } : {}),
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
      formName: "Video Release Form",
    },
  };

  postTrackingEvent(trackingPayload, {
    customFields: {
      unzcskRhAVF4P9jhRPBf: {
        value: "Accepted",
        label: "Video Release Accepted",
      },
    },
    imageDataFields: {
      "29E7PmoSq01enI1XRMoI": {
        dataUrl: input.signatureDataUrl,
        label: "Video Release Signature",
      },
    },
  });
};
