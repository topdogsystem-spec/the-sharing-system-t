// Competitor brands admin — list / create / edit / delete, single row per brand.

import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import {
  listCompetitorBrands,
  saveCompetitorBrand,
  deleteCompetitorBrand,
  type CompetitorBrand,
} from "@/lib/calculator-admin.functions";
import { Field, NumField } from "./calculator-form-fields";

const emptyCompetitor: Omit<CompetitorBrand, "id"> = {
  brand: "",
  calories_per_cup: 0,
  bag_weight_lbs: 0,
  price_per_bag: 0,
  owner: "",
  sort_order: 0,
};

export function CompetitorBrandsAdmin() {
  const list = useServerFn(listCompetitorBrands);
  const save = useServerFn(saveCompetitorBrand);
  const remove = useServerFn(deleteCompetitorBrand);
  const [rows, setRows] = useState<CompetitorBrand[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CompetitorBrand | null>(null);
  const [form, setForm] =
    useState<Omit<CompetitorBrand, "id">>(emptyCompetitor);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await list();
      setRows(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load brands.");
    } finally {
      setLoading(false);
    }
  }, [list]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function startNew() {
    setEditing(null);
    setForm(emptyCompetitor);
    setOpen(true);
  }
  function startEdit(r: CompetitorBrand) {
    const { id: _id, ...rest } = r;
    setEditing(r);
    setForm(rest);
    setOpen(true);
  }

  async function submit() {
    try {
      await save({ data: editing ? { id: editing.id, ...form } : form });
      toast.success(editing ? "Brand updated." : "Brand added.");
      setOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed.");
    }
  }

  const set = <K extends keyof typeof form>(k: K, v: string | number) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <Card className="border-border/60">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="font-heading text-base">
          Competitor Brands
        </CardTitle>
        <Button size="sm" onClick={startNew} className="gap-1.5">
          <Plus className="h-4 w-4" /> Add
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="max-h-[420px] space-y-2 overflow-y-auto">
            {rows.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/60 p-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.brand}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.owner || "—"} · {r.calories_per_cup} kcal/cup
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => startEdit(r)}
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
                        <AlertDialogTitle>Delete this brand?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={async () => {
                            try {
                              await remove({ data: { id: r.id } });
                              toast.success("Deleted.");
                              await refresh();
                            } catch (e) {
                              toast.error(
                                e instanceof Error
                                  ? e.message
                                  : "Delete failed.",
                              );
                            }
                          }}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Brand" : "Add Brand"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Brand"
              value={form.brand}
              onChange={(v) => set("brand", v)}
              className="col-span-2"
            />
            <NumField
              label="Calories/Cup"
              value={form.calories_per_cup}
              onChange={(v) => set("calories_per_cup", v)}
            />
            <NumField
              label="Bag Weight (lbs)"
              value={form.bag_weight_lbs}
              onChange={(v) => set("bag_weight_lbs", v)}
            />
            <NumField
              label="Price/Bag"
              value={form.price_per_bag}
              onChange={(v) => set("price_per_bag", v)}
            />
            <Field
              label="Owner"
              value={form.owner ?? ""}
              onChange={(v) => set("owner", v)}
            />
            <NumField
              label="Sort Order"
              value={form.sort_order}
              onChange={(v) => set("sort_order", v)}
            />
          </div>
          <DialogFooter>
            <Button onClick={submit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
