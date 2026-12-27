import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, UserPlus } from "lucide-react";

import { createContact } from "@/lib/contacts.functions";
import type { ContactRecord } from "@/lib/contact-types";
import { formatPhoneInput } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const EMPTY = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  notes: "",
  // The prospect's Life's Abundance rep ID, when they are one of our reps.
  repId: "",
  // Status flags: a client bought, a field rep is one of our own reps.
  isClient: false,
  isFieldRep: false,
};

export type ContactFormValues = typeof EMPTY;

/** Everything in the form that is typed as text (the two flags are booleans). */
type TextFieldKey = Exclude<keyof ContactFormValues, "isClient" | "isFieldRep">;

export const blankContactForm = (): ContactFormValues => ({ ...EMPTY });

/** The three contact types, in the order they are offered. */
export type ContactType = "prospect" | "client" | "field_rep";

const CONTACT_TYPE_OPTIONS: { value: ContactType; label: string }[] = [
  { value: "prospect", label: "New Prospect" },
  { value: "client", label: "Existing Client" },
  { value: "field_rep", label: "Existing Field Rep" },
];

/**
 * The same choice on a saved contact's card. A saved contact is already a
 * prospect unless something happened to them, so "New Prospect" is left out
 * and the two remaining labels read as the change that happened.
 */
const CONTACT_STATUS_OPTIONS: { value: ContactType; label: string }[] = [
  { value: "client", label: "Purchased" },
  { value: "field_rep", label: "Became Field Rep" },
];

/**
 * Once the contact is already a client or a field rep, the same two choices
 * read as the state they hold rather than the change that happened.
 */
const CONTACT_STATE_OPTIONS: { value: ContactType; label: string }[] = [
  { value: "client", label: "Client" },
  { value: "field_rep", label: "Field Rep" },
];

/** Which of the three types the two stored flags amount to. */
export function contactTypeOf(flags: {
  isClient: boolean;
  isFieldRep: boolean;
}): ContactType {
  if (flags.isFieldRep) return "field_rep";
  if (flags.isClient) return "client";
  return "prospect";
}

/**
 * The contact-type choice: radios on one line, wrapping only when the screen is
 * too narrow. Shared by the new-contact dialog ("full": three options) and the
 * saved contact's card ("status": Purchased / Became Field Rep).
 */
export function ContactTypeRadio({
  value,
  onChange,
  idPrefix = "contact-type",
  disabled = false,
  variant = "full",
  isProspect = true,
}: {
  value: ContactType;
  onChange: (next: ContactType) => void;
  idPrefix?: string;
  disabled?: boolean;
  /** "full" = the new-contact dialog; "status" = a saved contact's card. */
  variant?: "full" | "status";
  /**
   * On a saved card: true while the contact is still a prospect, so the two
   * choices read as the change that can happen ("Purchased" / "Became Field
   * Rep"). Once they are a client or a field rep the same two read as the
   * state they hold ("Client" / "Field Rep").
   */
  isProspect?: boolean;
}) {
  const options =
    variant === "status"
      ? isProspect
        ? CONTACT_STATUS_OPTIONS
        : CONTACT_STATE_OPTIONS
      : CONTACT_TYPE_OPTIONS;
  // A saved contact's card has no "New Prospect" option, so clicking the
  // selected one again clears both flags and makes them a prospect once more.
  const allowDeselect = variant === "status";

  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as ContactType)}
      disabled={disabled}
      // One row at every width: equal columns on a phone (a long label wraps
      // inside its own column), a single line once there is room.
      className={cn(
        "grid items-start gap-x-2 gap-y-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4",
        options.length === 3 ? "grid-cols-3" : "grid-cols-2",
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          htmlFor={`${idPrefix}-${option.value}`}
          onClick={() => {
            if (!allowDeselect || disabled) return;
            if (value === option.value) onChange("prospect");
          }}
          className="flex cursor-pointer items-start gap-1.5 text-xs leading-tight sm:items-center sm:text-sm"
        >
          <RadioGroupItem
            value={option.value}
            id={`${idPrefix}-${option.value}`}
            disabled={disabled}
            className="mt-0.5 shrink-0 sm:mt-0"
          />
          <span
            className={cn(
              "min-w-0 sm:whitespace-nowrap",
              value === option.value
                ? "font-semibold"
                : "text-muted-foreground",
            )}
          >
            {option.label}
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

export function ContactFormFields({
  values,
  onChange,
  idPrefix = "contact",
  showStatus = false,
}: {
  values: ContactFormValues;
  onChange: (next: ContactFormValues) => void;
  idPrefix?: string;
  /** Show the Client / Field Rep checkboxes (the new-contact dialog does). */
  showStatus?: boolean;
}) {
  const set = (key: TextFieldKey) => (value: string) =>
    onChange({ ...values, [key]: value });

  return (
    <div className="space-y-3">
      {/* First and last name sit side by side at every width. */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-first`}>First name</Label>
          <Input
            id={`${idPrefix}-first`}
            value={values.firstName}
            onChange={(e) => set("firstName")(e.target.value)}
            maxLength={80}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-last`}>Last name</Label>
          <Input
            id={`${idPrefix}-last`}
            value={values.lastName}
            onChange={(e) => set("lastName")(e.target.value)}
            maxLength={80}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-email`}>Email</Label>
          <Input
            id={`${idPrefix}-email`}
            type="email"
            value={values.email}
            onChange={(e) => set("email")(e.target.value)}
            maxLength={200}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-phone`}>Phone</Label>
          <Input
            id={`${idPrefix}-phone`}
            type="tel"
            inputMode="tel"
            value={values.phone}
            // The dashes are inserted as the digits are typed (555-123-4567).
            onChange={(e) => set("phone")(formatPhoneInput(e.target.value))}
            placeholder="555-123-4567"
            maxLength={40}
          />
        </div>
        {/* A rep ID lets the contact manager recognise a contact who is also a
            member account, even when their email on file is different. */}
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-rep-id`}>
            Rep ID #{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>
          <Input
            id={`${idPrefix}-rep-id`}
            value={values.repId}
            onChange={(e) => set("repId")(e.target.value)}
            placeholder="Life's Abundance rep ID"
            maxLength={40}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-address1`}>
          Address{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id={`${idPrefix}-address1`}
          value={values.addressLine1}
          onChange={(e) => set("addressLine1")(e.target.value)}
          placeholder="Street address"
          maxLength={200}
        />
      </div>
      {/* Narrow screens pair apartment+city, then state+ZIP; wide screens keep
          the apartment on its own full-width row. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Input
          aria-label="Address line 2"
          className="sm:col-span-3"
          value={values.addressLine2}
          onChange={(e) => set("addressLine2")(e.target.value)}
          placeholder="Apt, suite, etc."
          maxLength={200}
        />
        <Input
          aria-label="City"
          value={values.city}
          onChange={(e) => set("city")(e.target.value)}
          placeholder="City"
          maxLength={80}
        />
        <Input
          aria-label="State"
          value={values.state}
          onChange={(e) => set("state")(e.target.value)}
          placeholder="State"
          maxLength={80}
        />
        <Input
          aria-label="ZIP code"
          value={values.postalCode}
          onChange={(e) => set("postalCode")(e.target.value)}
          placeholder="ZIP"
          maxLength={20}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-notes`}>Notes</Label>
        <Textarea
          id={`${idPrefix}-notes`}
          value={values.notes}
          onChange={(e) => set("notes")(e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder="Anything worth remembering about this prospect"
        />
      </div>

      {/* Contact type: one choice, inline at every width, so an existing client
          or field rep can be added straight away. A field rep supersedes the
          client badge on the heat circle. */}
      {showStatus && (
        <div className="space-y-1.5">
          <Label>Choose Contact Type</Label>
          <ContactTypeRadio
            value={contactTypeOf(values)}
            onChange={(type) =>
              onChange({
                ...values,
                isClient: type === "client",
                isFieldRep: type === "field_rep",
              })
            }
            idPrefix={`${idPrefix}-type`}
          />
        </div>
      )}
    </div>
  );
}

export function ContactFormDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (contact: ContactRecord) => void;
}) {
  const create = useServerFn(createContact);
  const [values, setValues] = useState<ContactFormValues>(blankContactForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(blankContactForm());
      setError(null);
    }
  }, [open]);

  const submit = async () => {
    if (!values.firstName.trim()) {
      setError("First name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await create({ data: values });
      if (!result.ok) {
        setError(
          result.error === "duplicate_email"
            ? "You already have a contact with that email address."
            : "Could not save this contact. Please try again.",
        );
        return;
      }
      if (result.contact) onCreated(result.contact);
      onOpenChange(false);
    } catch {
      setError("Could not save this contact. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading">
            <UserPlus className="h-5 w-5 text-primary" />
            New contact
          </DialogTitle>
          <DialogDescription>
            Save a prospect before you share anything with them. You can share
            to them from their contact card once saved.
          </DialogDescription>
        </DialogHeader>

        <ContactFormFields
          values={values}
          onChange={setValues}
          idPrefix="new-contact"
          showStatus
        />

        {error && (
          <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save contact
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
