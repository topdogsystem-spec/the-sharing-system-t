import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, UserPlus } from "lucide-react";

import { createContact } from "@/lib/contacts.functions";
import type { ContactRecord } from "@/lib/contact-types";
import { formatPhoneInput } from "@/lib/phone";
import { Button } from "@/components/ui/button";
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
};

export type ContactFormValues = typeof EMPTY;

export const blankContactForm = (): ContactFormValues => ({ ...EMPTY });

export function ContactFormFields({
  values,
  onChange,
  idPrefix = "contact",
}: {
  values: ContactFormValues;
  onChange: (next: ContactFormValues) => void;
  idPrefix?: string;
}) {
  const set = (key: keyof ContactFormValues) => (value: string) =>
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

      <div className="grid gap-3 sm:grid-cols-2">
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
