import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search, UserPlus, Users } from "lucide-react";

import { getContactManagerData } from "@/lib/contacts.functions";
import {
  badgeTierFor,
  contactFullName,
  type ContactRecord,
  type ContactWithStats,
} from "@/lib/contact-types";
import {
  isInSortGroup,
  SORT_GROUP_EMPTY,
  SORT_GROUP_LABELS,
  sortContacts,
  type ContactSortMode,
} from "@/lib/contact-sort";
import { useIsStackedLayout } from "@/hooks/useIsStackedLayout";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ContactDetailPanel } from "./ContactDetailPanel";
import { ContactFormDialog } from "./ContactFormDialog";
import { ContactScoreCircle } from "./ContactScoreCircle";

// One sort control, rendered twice: inline with the search box on narrow
// screens and beside the "shown" count on wide ones.
function SortControl({
  sort,
  onChange,
  triggerClassName,
}: {
  sort: ContactSortMode;
  onChange: (value: ContactSortMode) => void;
  triggerClassName: string;
}) {
  return (
    <Select value={sort} onValueChange={(v) => onChange(v as ContactSortMode)}>
      <SelectTrigger className={triggerClassName} aria-label="Sort contacts">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="hot">Hottest first</SelectItem>
        <SelectItem value="client">Clients first</SelectItem>
        <SelectItem value="rep">Field reps first</SelectItem>
        <SelectItem value="recent">Most recent</SelectItem>
        <SelectItem value="name">Name A–Z</SelectItem>
      </SelectContent>
    </Select>
  );
}

const matchesQuery = (contact: ContactWithStats, query: string) => {
  if (!query) return true;
  const haystack = [
    contactFullName(contact),
    contact.email,
    contact.phone,
    contact.city,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
};

export function ContactManager() {
  const fetchData = useServerFn(getContactManagerData);
  const navigate = useNavigate();
  // One column below `lg`: the selected contact expands inside the list.
  const stacked = useIsStackedLayout();

  const [contacts, setContacts] = useState<ContactWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ContactSortMode>("hot");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // A `silent` refresh (the Orders tab autosaving, or details being saved)
  // updates the data without flipping the list into its loading state. Showing
  // the loading block replaces the list, which unmounts the expanded contact on
  // a phone — the page collapses and drops back to the top while the member is
  // still typing — and flashes the list on a desktop.
  const refresh = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const result = await fetchData();
        setContacts(result.contacts);
      } catch {
        if (!silent) {
          setLoadError(
            "Could not load your contacts. Please refresh the page.",
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [fetchData],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortContacts(
      contacts.filter((c) => matchesQuery(c, q)),
      sort,
    );
  }, [contacts, query, sort]);

  // The group a group sort leads with (Clients / Field reps), so the list can
  // label it and say so when nobody is in it.
  const groupLabel = SORT_GROUP_LABELS[sort];
  const groupEmpty =
    Boolean(groupLabel) && !filtered.some((c) => isInSortGroup(c, sort));

  // Stacked layout starts collapsed: nothing is open until a name is tapped,
  // and tapping the open name again closes it back to the plain list.
  const selected =
    filtered.find((c) => c.id === selectedId) ??
    (stacked ? null : (filtered[0] ?? null));

  const hotCount = contacts.filter((c) => c.tier === "hot").length;

  const handleSaved = (saved: ContactRecord) => {
    setContacts((prev) =>
      prev.map((c) =>
        c.id === saved.id
          ? {
              ...c,
              ...saved,
              // Keep the derived fields the server computed.
              stats: c.stats,
              score: c.score,
              tier: c.tier,
              history: c.history,
            }
          : c,
      ),
    );
    // Re-score from the server so the badge reflects the edited details.
    void refresh({ silent: true });
  };

  const handleDeleted = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  // A Client / Field Rep toggle was flipped: merge the saved record so the heat
  // circle badge and the sort order update without a reload.
  const handleStatusChanged = (saved: ContactRecord) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === saved.id ? { ...c, ...saved } : c)),
    );
  };

  const handleCreated = (created: ContactRecord) => {
    setSelectedId(created.id);
    void refresh();
  };

  const handleShare = (contact: ContactWithStats) => {
    navigate({ to: "/", search: { contact: contact.id } });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold tracking-tight">
            Contact manager
          </h2>
          <p className="text-sm text-muted-foreground">
            {contacts.length === 0
              ? "Save prospects here, then share a bundle straight to them."
              : `${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"}${
                  hotCount > 0 ? ` · ${hotCount} hot` : ""
                }`}
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Add contact
        </Button>
      </div>

      {loadError && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {loadError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Contact list */}
        <Card className="border-border/60">
          <CardContent className="p-3">
            {/* Narrow screens: search and sort share one row at the same
                height. Wide screens: sort sits beside the "shown" count. */}
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search contacts…"
                  aria-label="Search contacts"
                  className="pl-9"
                />
              </div>
              <SortControl
                sort={sort}
                onChange={setSort}
                triggerClassName="h-10 w-[142px] shrink-0 text-xs lg:hidden"
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {filtered.length} shown
              </span>
              <SortControl
                sort={sort}
                onChange={setSort}
                triggerClassName="hidden h-8 w-[142px] text-xs lg:flex"
              />
            </div>

            {/* A group sort with nobody in the group: say so, so the list not
                moving reads as "no clients yet" rather than a broken sort. */}
            {groupEmpty && !loading && (
              <p className="mt-2 rounded-md border border-dashed border-border px-2.5 py-2 text-xs text-muted-foreground">
                {SORT_GROUP_EMPTY[sort]}
              </p>
            )}

            {/* Wide screens: the list shows ten cards (72px each + 4px gaps =
                756px) before it scrolls. Narrow screens stay uncapped so the
                page scrolls and an expanded contact gets its full height. */}
            <div className="mt-2 max-h-none space-y-1 overflow-y-auto pr-1 lg:max-h-[756px]">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading contacts…
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-3 py-10 text-center">
                  <Users className="h-6 w-6 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    {contacts.length === 0
                      ? "No contacts yet."
                      : "No contacts match that search."}
                  </p>
                  {contacts.length === 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDialogOpen(true)}
                    >
                      Add your first contact
                    </Button>
                  )}
                </div>
              ) : (
                filtered.map((contact, index) => {
                  const active = selected?.id === contact.id;
                  // Under "Clients first" / "Field reps first" the leading
                  // group gets a heading and a divider, so the grouping is
                  // visible even when those contacts were already the hottest.
                  const inGroup = isInSortGroup(contact, sort);
                  const startsGroup =
                    inGroup &&
                    (index === 0 || !isInSortGroup(filtered[index - 1], sort));
                  const endsGroup =
                    inGroup &&
                    (index === filtered.length - 1 ||
                      !isInSortGroup(filtered[index + 1], sort));
                  return (
                    <div key={contact.id}>
                      {startsGroup && groupLabel && (
                        <p className="px-1 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                          {groupLabel}
                        </p>
                      )}
                      {/* The row is a container, not a button: the temperature
                          pill is its own button (it opens the heat explainer),
                          so it cannot sit inside the row's select button. */}
                      <div
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors",
                          active
                            ? "border-primary/40 bg-primary/10"
                            : "border-muted-foreground/45 bg-transparent hover:bg-accent",
                        )}
                      >
                        {/* The heat circle replaces the initials avatar: the
                            score sits inside it, the temperature word under
                            it, so the list reads as a ranking at a glance. */}
                        <ContactScoreCircle
                          tier={badgeTierFor(contact)}
                          score={contact.score}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedId(stacked && active ? null : contact.id)
                          }
                          aria-expanded={stacked ? active : undefined}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {contactFullName(contact)}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {contact.email || "No email"}
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {contact.phone || "No phone"}
                            </span>
                          </span>
                        </button>
                      </div>
                      {endsGroup && (
                        <div className="my-1 border-t border-border/60" />
                      )}
                      {/* Stacked layout: the contact opens inline, accordion style. */}
                      {stacked && active && selected && (
                        <div className="mt-2 min-w-0">
                          <ContactDetailPanel
                            contact={selected}
                            onSaved={handleSaved}
                            onDeleted={handleDeleted}
                            onShare={handleShare}
                            onStatusChanged={handleStatusChanged}
                            onOrdersChanged={() =>
                              void refresh({ silent: true })
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Selected contact — the wide layout keeps it beside the list. */}
        {!stacked &&
          (selected ? (
            <ContactDetailPanel
              key={selected.id}
              contact={selected}
              onSaved={handleSaved}
              onDeleted={handleDeleted}
              onShare={handleShare}
              onStatusChanged={handleStatusChanged}
              onOrdersChanged={() => void refresh({ silent: true })}
            />
          ) : (
            <Card className="border-border/60">
              <CardContent className="flex h-full min-h-[280px] flex-col items-center justify-center gap-2 p-6 text-center">
                <Users className="h-8 w-8 text-muted-foreground" />
                <p className="font-heading text-lg font-semibold">
                  No contact selected
                </p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Add a prospect to keep their details, see everything you have
                  sent them, and share a bundle straight to them.
                </p>
                <Button
                  variant="outline"
                  className="mt-1"
                  onClick={() => setDialogOpen(true)}
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add contact
                </Button>
              </CardContent>
            </Card>
          ))}
      </div>

      <ContactFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={handleCreated}
      />
    </div>
  );
}
