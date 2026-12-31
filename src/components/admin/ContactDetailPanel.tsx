import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import {
  ChevronDown,
  Clock,
  Eye,
  Loader2,
  Mail,
  MessageSquare,
  MonitorSmartphone,
  MousePointerClick,
  Phone,
  PlayCircle,
  Send,
  Share2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  deleteContact,
  setContactStatus,
  updateContact,
} from "@/lib/contacts.functions";
import {
  badgeTierFor,
  contactFullName,
  type ContactRecord,
  type ContactWithStats,
} from "@/lib/contact-types";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { useCanText } from "@/hooks/useCanText";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ContactFormFields,
  ContactTypeRadio,
  contactTypeOf,
  type ContactFormValues,
  type ContactType,
} from "./ContactFormDialog";
import {
  ContactEngagementTabs,
  type ContactEngagementTab,
} from "./ContactEngagementTabs";
import { ContactCalcStatsTiles } from "./ContactCalcStatsTiles";
import { ContactDevicesValue } from "./ContactDevicesValue";
import { ContactScoreCircle } from "./ContactScoreCircle";
import { ContactMembershipBadges } from "./ContactMembershipBadges";

const toFormValues = (contact: ContactRecord): ContactFormValues => ({
  firstName: contact.firstName,
  lastName: contact.lastName,
  email: contact.email ?? "",
  phone: contact.phone ?? "",
  addressLine1: contact.addressLine1 ?? "",
  addressLine2: contact.addressLine2 ?? "",
  city: contact.city ?? "",
  state: contact.state ?? "",
  postalCode: contact.postalCode ?? "",
  notes: contact.notes ?? "",
  repId: contact.repId ?? "",
  // Carried through the details form so a save never clears them; the status
  // itself is toggled by the Client / Field Rep buttons at the top of the card.
  isClient: contact.isClient,
  isFieldRep: contact.isFieldRep,
});

function StatTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card px-3 py-2.5">
      <div className="mb-1 flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="text-[11px] font-semibold uppercase tracking-wide">
          {label}
        </span>
      </div>
      <p className="text-lg font-bold tabular-nums leading-none">{value}</p>
    </div>
  );
}

export function ContactDetailPanel({
  contact,
  onSaved,
  onDeleted,
  onShare,
  onStatusChanged,
  onOrdersChanged,
}: {
  contact: ContactWithStats;
  onSaved: (contact: ContactRecord) => void;
  onDeleted: (id: string) => void;
  onShare: (contact: ContactWithStats) => void;
  onStatusChanged: (contact: ContactRecord) => void;
  /** Order details or a recorded order changed — reload the contact list. */
  onOrdersChanged: () => void;
}) {
  const update = useServerFn(updateContact);
  const remove = useServerFn(deleteContact);
  const setStatusFn = useServerFn(setContactStatus);
  const [values, setValues] = useState<ContactFormValues>(() =>
    toFormValues(contact),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Details start folded so the engagement numbers get the room.
  const [detailsOpen, setDetailsOpen] = useState(false);
  // Which engagement tab is open, owned here so the numbers above can follow
  // it: Calc Stats swaps the engagement tiles for the calculator's own.
  const [engagementTab, setEngagementTab] =
    useState<ContactEngagementTab>("share");
  // A contact-type radio is mid-save.
  const [statusSaving, setStatusSaving] = useState(false);
  // Phones get Call and Text buttons for the number. The Text one is dropped on
  // a desktop with no messaging app to hand an `sms:` link to, so it can never
  // read as a broken button.
  const canText = useCanText();

  // Switching to another contact in the list loads that contact's fields. A
  // background refresh (the Orders tab autosaving) leaves the panel alone: it
  // must not fold the details the member has open or drop half-typed edits,
  // which on a phone also moves the page under them.
  const loadedContactId = useRef(contact.id);
  useEffect(() => {
    if (loadedContactId.current === contact.id) return;
    loadedContactId.current = contact.id;
    setValues(toFormValues(contact));
    setError(null);
    setDetailsOpen(false);
    setEngagementTab("share");
  }, [contact.id]);

  const dirty = (Object.keys(values) as (keyof ContactFormValues)[]).some(
    (key) => values[key] !== toFormValues(contact)[key],
  );

  const save = async () => {
    if (!values.firstName.trim()) {
      setError("First name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await update({
        data: { ...values, contactId: contact.id },
      });
      if (!result.ok) {
        setError(
          result.error === "duplicate_email"
            ? "You already have a contact with that email address."
            : "Could not save changes. Please try again.",
        );
        return;
      }
      if (result.contact) onSaved(result.contact);
    } catch {
      setError("Could not save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    setDeleting(true);
    try {
      const result = await remove({ data: { contactId: contact.id } });
      if (result.ok) onDeleted(contact.id);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  // The contact type is one of three mutually exclusive choices, picked from
  // the radios under the email and phone. A field rep supersedes the client
  // badge on the heat circle. The choice saves on click, without the details
  // form, so the badge and the sort order update straight away.
  const setType = async (type: ContactType) => {
    const next = {
      isClient: type === "client",
      isFieldRep: type === "field_rep",
    };
    const previous = {
      isClient: contact.isClient,
      isFieldRep: contact.isFieldRep,
    };
    // Flip the radios immediately; the server confirms a moment later.
    setValues((current) => ({ ...current, ...next }));
    setStatusSaving(true);
    try {
      const result = await setStatusFn({
        data: { contactId: contact.id, ...next },
      });
      if (!result.ok || !result.contact) {
        setValues((current) => ({ ...current, ...previous }));
        toast.error("Could not update this contact's type.");
        return;
      }
      onStatusChanged(result.contact);
    } catch {
      setValues((current) => ({ ...current, ...previous }));
      toast.error("Could not update this contact's type.");
    } finally {
      setStatusSaving(false);
    }
  };

  const lastActivity = contact.stats.lastActivityAt
    ? formatDistanceToNow(new Date(contact.stats.lastActivityAt), {
        addSuffix: true,
      })
    : "No activity yet";

  // Email and phone are rendered as mailto:/tel: links below the name, so no
  // joined summary string is needed.

  // Share/Delete sit top-right on every width, inline with the name.
  const actions = (
    <>
      <Button size="sm" onClick={() => onShare(contact)}>
        <Share2 className="mr-1.5 h-4 w-4" />
        Share
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="text-destructive hover:text-destructive"
        onClick={() => setConfirmDelete(true)}
        aria-label={`Delete ${contactFullName(contact)}`}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </>
  );

  // The contact-type radios sit directly under the email and phone at every
  // width: inside the name column on wide screens, and under the full-width
  // email / phone buttons on phones. The id prefix differs so the two copies
  // never share DOM ids.
  const typeRadios = (idPrefix: string) => (
    <div className="flex items-center gap-2">
      <ContactTypeRadio
        value={contactTypeOf(values)}
        onChange={(type) => void setType(type)}
        idPrefix={idPrefix}
        variant="status"
        isProspect={!values.isClient && !values.isFieldRep}
        disabled={statusSaving}
      />
      {statusSaving && (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
      )}
    </div>
  );

  return (
    <Card className="border-border/60 shadow-none">
      <CardContent className="p-4 sm:p-5">
        {/* Identity + actions. Below `lg` the list row above already shows the
            heat circle, so the expanded panel leads with the name and contact
            line and keeps Share/Delete inline with them. */}
        <div className="mb-3 flex items-start justify-between gap-3 sm:mb-4">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <ContactScoreCircle
              tier={badgeTierFor(contact)}
              score={contact.score}
              size="md"
              className="hidden lg:flex"
            />
            <div className="min-w-0 flex-1">
              {/* Name, with the member / Share Plus chips beside it on wider
                  screens; on a phone they drop to their own line so the name
                  keeps its room next to Share and delete. */}
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="truncate font-heading text-lg font-bold leading-tight">
                  {contactFullName(contact)}
                </h3>
                <ContactMembershipBadges
                  membership={contact.membership}
                  className="hidden sm:inline-flex"
                />
              </div>
              <ContactMembershipBadges
                membership={contact.membership}
                className="mt-1 sm:hidden"
              />
              <div className="mt-1 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  {contact.email || contact.phone ? (
                    <>
                      {/* Wide screens: the same two as compact inline links. */}
                      <div className="hidden text-xs text-muted-foreground sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
                        {contact.email && (
                          <a
                            href={`mailto:${contact.email}`}
                            title={`Email ${contact.email}`}
                            className="inline-flex min-w-0 items-center gap-1 transition-colors hover:text-primary hover:underline"
                          >
                            <Mail className="h-3 w-3 shrink-0" />
                            <span className="min-w-0 truncate">
                              {contact.email}
                            </span>
                          </a>
                        )}
                        {contact.phone && (
                          <a
                            href={`tel:${normalizePhone(contact.phone)}`}
                            title={`Call ${formatPhone(contact.phone)}`}
                            className="inline-flex min-w-0 items-center gap-1 transition-colors hover:text-primary hover:underline"
                          >
                            <Phone className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {formatPhone(contact.phone)}
                            </span>
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No email or phone yet
                    </p>
                  )}
                </div>
              </div>

              {/* Contact type — sits directly under the email and phone. A
                  saved contact is a prospect unless one of these is picked, so
                  the two choices read as the change that can happen; once they
                  are a client or a field rep the same two read as the state
                  they hold. Clicking the selected one again clears it. */}
              <div className="mt-2 hidden sm:block">
                {typeRadios(`contact-${contact.id}-type`)}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-start gap-2">{actions}</div>
        </div>

        {/* Phones: the email and the number are full-width tap targets on their
            own row, so the Share and delete buttons cannot squeeze them. The
            number gets its own Call and Text buttons — the member picks how to
            reach the prospect. */}
        <div className="mb-4 flex flex-col gap-2 sm:hidden">
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-auto w-full justify-start gap-2 py-2 text-xs font-medium",
              )}
            >
              <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 truncate">{contact.email}</span>
            </a>
          )}
          {contact.phone && (
            <div className="flex items-stretch gap-2">
              <a
                href={`tel:${normalizePhone(contact.phone)}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-auto min-w-0 flex-1 justify-start gap-2 py-2 text-xs font-medium",
                )}
              >
                <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 truncate">
                  {formatPhone(contact.phone)}
                </span>
              </a>
              {canText && (
                <a
                  href={`sms:${normalizePhone(contact.phone)}`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-auto shrink-0 gap-2 py-2 text-xs font-medium",
                  )}
                >
                  <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                  Text
                </a>
              )}
            </div>
          )}
          {/* The contact type stays directly under the email and phone. */}
          <div className="mt-1">
            {typeRadios(`contact-${contact.id}-type-m`)}
          </div>
        </div>

        {/* Contact details — folded by default, full width when open. */}
        <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-left transition-colors hover:bg-accent"
              aria-expanded={detailsOpen}
            >
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  detailsOpen && "rotate-180",
                )}
              />
              <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                View contact details
              </span>
              {dirty && (
                <span className="ml-auto shrink-0 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                  Unsaved
                </span>
              )}
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3">
            <ContactFormFields
              values={values}
              onChange={setValues}
              idPrefix={`contact-${contact.id}`}
            />
            {error && (
              <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-3 flex items-center gap-2">
              <Button size="sm" onClick={save} disabled={saving || !dirty}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Save changes
              </Button>
              {dirty && !saving && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setValues(toFormValues(contact));
                    setError(null);
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Engagement — its own full-width row. Last activity rides beside the
            heading instead of taking a tile, so the numbers get the room. */}
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Total engagement
            </h4>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Last activity:{" "}
                <span className="font-semibold text-foreground">
                  {lastActivity}
                </span>
              </span>
            </p>
          </div>
          {/* Calc Stats swaps the engagement numbers for the calculator's own:
              the foods on file, how many pets are saved, what that food costs,
              the brand they compared against, and whether the plan was
              printed. */}
          {engagementTab === "calc" ? (
            <ContactCalcStatsTiles contact={contact} />
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <StatTile
                icon={<Send className="h-3.5 w-3.5" />}
                label="Links sent"
                value={contact.stats.linksSent}
              />
              <StatTile
                icon={<Eye className="h-3.5 w-3.5" />}
                label="Page views"
                value={contact.stats.pageViews}
              />
              <StatTile
                icon={<MousePointerClick className="h-3.5 w-3.5" />}
                label="Shop Now"
                value={contact.stats.buyClicks}
              />
              <StatTile
                icon={<MousePointerClick className="h-3.5 w-3.5" />}
                label="Learn More"
                value={contact.stats.learnMoreClicks}
              />
              <StatTile
                icon={<PlayCircle className="h-3.5 w-3.5" />}
                label="Video views"
                value={contact.stats.completions}
              />
              {/* What they read the share on — a phone almost always, and that
                  is where a Shop Now tap happens. */}
              <StatTile
                icon={<MonitorSmartphone className="h-3.5 w-3.5" />}
                label="Devices"
                value={<ContactDevicesValue devices={contact.stats.devices} />}
              />
            </div>
          )}

          {/* Share Stats / Calc Stats / Orders — the panel slides between them. */}
          <div className="mt-4">
            <ContactEngagementTabs
              contact={contact}
              onChanged={onOrdersChanged}
              tab={engagementTab}
              onTabChange={setEngagementTab}
            />
          </div>
        </div>
      </CardContent>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {contactFullName(contact)}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes the contact and their saved details. Links you
              already sent keep working, but they will no longer be grouped
              under this contact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemove}
              disabled={deleting}
              className={cn("bg-destructive text-destructive-foreground")}
            >
              {deleting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Delete contact
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
