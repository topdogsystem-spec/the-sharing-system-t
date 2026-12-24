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

type SortMode = "hot" | "client" | "rep" | "recent" | "name";

// One sort control, rendered twice: inline with the search box on narrow
// screens and beside the "shown" count on wide ones.
function SortControl({
  sort,
  onChange,
  triggerClassName,
}: {
  sort: SortMode;
  onChange: (value: SortMode) => void;
  triggerClassName: string;
}) {
  return (
    <Select value={sort} onValueChange={(v) => onChange(v as SortMode)}>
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
  const [sort, setSort] = useState<SortMode>("hot");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await fetchData();
      setContacts(result.contacts);
    } catch {
      setLoadError("Could not load your contacts. Please refresh the page.");
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = contacts.filter((c) => matchesQuery(c, q));
    const sorted = [...list];
    if (sort === "hot") {
      sorted.sort(
        (a, b) =>
          b.score - a.score ||
          new Date(b.stats.lastActivityAt ?? b.createdAt).getTime() -
            new Date(a.stats.lastActivityAt ?? a.createdAt).getTime(),
      );
    } else if (sort === "client") {
      // Clients and field reps rise to the top, then the hottest of them.
      const isClientish = (c: ContactWithStats) => {
        const badge = badgeTierFor(c);
        return badge === "client" || badge === "rep";
      };
      sorted.sort(
        (a, b) =>
          Number(isClientish(b)) - Number(isClientish(a)) || b.score - a.score,
      );
    } else if (sort === "rep") {
      // Field reps first, then clients, then the hottest of the rest.
      const rank = (c: ContactWithStats) => {
        const badge = badgeTierFor(c);
        return badge === "rep" ? 2 : badge === "client" ? 1 : 0;
      };
      sorted.sort((a, b) => rank(b) - rank(a) || b.score - a.score);
    } else if (sort === "recent") {
      sorted.sort(
        (a, b) =>
          new Date(b.stats.lastActivityAt ?? b.createdAt).getTime() -
          new Date(a.stats.lastActivityAt ?? a.createdAt).getTime(),
      );
    } else {
      sorted.sort((a, b) =>
        contactFullName(a).localeCompare(contactFullName(b)),
      );
    }
    return sorted;
  }, [contacts, query, sort]);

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
    void refresh();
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

            <div className="mt-2 max-h-none space-y-1 overflow-y-auto pr-1 lg:max-h-[520px]">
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
                filtered.map((contact) => {
                  const active = selected?.id === contact.id;
                  return (
                    <div key={contact.id}>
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
                      {/* Stacked layout: the contact opens inline, accordion style. */}
                      {stacked && active && selected && (
                        <div className="mt-2 min-w-0">
                          <ContactDetailPanel
                            contact={selected}
                            onSaved={handleSaved}
                            onDeleted={handleDeleted}
                            onShare={handleShare}
                            onStatusChanged={handleStatusChanged}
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
