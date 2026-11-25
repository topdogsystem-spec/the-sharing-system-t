// Right-side Sheet for managing pet profiles. List + edit form, with
// shareable link generation. Listens for the `open-pet-profile` window event.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus, Copy } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { usePetProfiles, type PetProfile } from "@/hooks/usePetProfiles";
import { ACTIVITY_LABELS } from "@/lib/calculator-math";

const EMPTY: Omit<PetProfile, "id"> = {
  parentName: "",
  email: "",
  petName: "",
  species: "Dog",
  breed: "",
  sex: "Male",
  weight: "",
  age: "",
  activityLevel: "typical",
  currentFood: "",
  notes: "",
};

export function PetProfileDialog() {
  const { profiles, addProfile, updateProfile, deleteProfile } =
    usePetProfiles();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PetProfile, "id">>(EMPTY);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("open-pet-profile", handler);
    return () => window.removeEventListener("open-pet-profile", handler);
  }, []);

  function startNew() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(p: PetProfile) {
    setEditingId(p.id);
    const { id: _id, ...rest } = p;
    setForm(rest);
  }

  function save() {
    if (!form.petName.trim()) {
      toast.error("Pet name is required.");
      return;
    }
    if (editingId) {
      updateProfile(editingId, form);
      toast.success("Pet profile updated.");
    } else {
      addProfile(form);
      toast.success("Pet profile saved.");
    }
    setEditingId(null);
    setForm(EMPTY);
  }

  function copyShareLink() {
    if (profiles.length === 0) {
      toast.error("No profiles to share yet.");
      return;
    }
    const encoded = btoa(JSON.stringify(profiles));
    const url = `${window.location.origin}${window.location.pathname}?profiles=${encoded}`;
    navigator.clipboard.writeText(url).then(
      () => toast.success("Profiles link copied to clipboard."),
      () => toast.error("Could not copy link."),
    );
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Pet Profiles</SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {/* Profile list */}
          {profiles.length > 0 && (
            <div className="space-y-2">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{p.petName}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.species} · {p.breed} · {p.weight} lbs
                      </p>
                      {p.dailyCost != null && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Daily cost: ${p.dailyCost?.toFixed(2)} ·{" "}
                          {p.dailyCups?.toFixed(1)} cups · Autoship{" "}
                          {p.autoshipDays}d
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(p)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              Delete {p.petName}?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              This cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => {
                                deleteProfile(p.id);
                                toast.success("Profile deleted.");
                              }}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Edit / add form */}
          <div className="space-y-3 rounded-lg border border-border/60 p-4">
            <p className="text-sm font-semibold">
              {editingId ? "Edit Pet" : "Add Pet"}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Your Name</Label>
                <Input
                  value={form.parentName}
                  onChange={(e) => set("parentName", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Pet's Name</Label>
                <Input
                  value={form.petName}
                  onChange={(e) => set("petName", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Breed</Label>
                <Input
                  value={form.breed}
                  onChange={(e) => set("breed", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Species</Label>
              <RadioGroup
                value={form.species}
                onValueChange={(v) => set("species", v as "Dog" | "Cat")}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Dog" id="sp-dog" />
                  <Label htmlFor="sp-dog" className="font-normal">
                    Dog
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Cat" id="sp-cat" />
                  <Label htmlFor="sp-cat" className="font-normal">
                    Cat
                  </Label>
                </div>
              </RadioGroup>
            </div>
            <div className="space-y-1">
              <Label>Sex</Label>
              <RadioGroup
                value={form.sex}
                onValueChange={(v) => set("sex", v as "Male" | "Female")}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Male" id="sx-m" />
                  <Label htmlFor="sx-m" className="font-normal">
                    Male
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="Female" id="sx-f" />
                  <Label htmlFor="sx-f" className="font-normal">
                    Female
                  </Label>
                </div>
              </RadioGroup>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Weight (lbs)</Label>
                <Input
                  type="number"
                  value={form.weight}
                  onChange={(e) => set("weight", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Age (years)</Label>
                <Input
                  value={form.age}
                  onChange={(e) => set("age", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Activity Level</Label>
              <Select
                value={form.activityLevel}
                onValueChange={(v) => set("activityLevel", v)}
              >
                <SelectTrigger>
                  <SelectValue>
                    {ACTIVITY_LABELS[form.activityLevel] ?? "Typical"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Current Food Brand</Label>
              <Input
                value={form.currentFood}
                onChange={(e) => set("currentFood", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Additional Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                rows={2}
              />
            </div>
          </div>
        </div>

        <SheetFooter className="mt-4 flex-wrap gap-2">
          <Button variant="outline" onClick={copyShareLink} className="gap-1.5">
            <Copy className="h-4 w-4" /> Save Profiles Link
          </Button>
          {!editingId && (
            <Button variant="ghost" onClick={startNew} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add Another Pet
            </Button>
          )}
          <Button onClick={save}>
            {editingId ? "Save Changes" : "Save Pet"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
