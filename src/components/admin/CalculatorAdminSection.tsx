// Admin CRUD screens for the calculator reference tables (food_products +
// competitor_brands). Wired into the existing admin area's "Members"-style
// tab layout. Uses authenticated server functions; no anon writes.

import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  listFoodProducts,
  saveFoodProduct,
  deleteFoodProduct,
  listCompetitorBrands,
  saveCompetitorBrand,
  deleteCompetitorBrand,
  type FoodProduct,
  type CompetitorBrand,
} from "@/lib/calculator-admin.functions";

const emptyFood: Omit<FoodProduct, "id"> = {
  brand: "",
  size: "",
  product_group: "",
  kcal_kg: 0,
  kcal_cup: 0,
  chews_per_container: 0,
  retail_price: 0,
  wholesale_price: 0,
  bag_weight_lbs: 0,
  bag_price: 0,
  bag_price_retail: 0,
  system_price: 0,
  sort_order: 0,
};

const emptyCompetitor: Omit<CompetitorBrand, "id"> = {
  brand: "",
  calories_per_cup: 0,
  bag_weight_lbs: 0,
  price_per_bag: 0,
  owner: "",
  sort_order: 0,
};

export function CalculatorAdminSection() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <FoodProductsAdmin />
      <CompetitorBrandsAdmin />
    </div>
  );
}

function FoodProductsAdmin() {
  const list = useServerFn(listFoodProducts);
  const save = useServerFn(saveFoodProduct);
  const remove = useServerFn(deleteFoodProduct);
  const [rows, setRows] = useState<FoodProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FoodProduct | null>(null);
  const [form, setForm] = useState<Omit<FoodProduct, "id">>(emptyFood);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await list();
      setRows(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, [list]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function startNew() {
    setEditing(null);
    setForm(emptyFood);
    setOpen(true);
  }
  function startEdit(r: FoodProduct) {
    const { id: _id, ...rest } = r;
    setEditing(r);
    setForm(rest);
    setOpen(true);
  }

  async function submit() {
    try {
      await save({ data: editing ? { id: editing.id, ...form } : form });
      toast.success(editing ? "Product updated." : "Product added.");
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
        <CardTitle className="font-heading text-base">Food Products</CardTitle>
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
                    {r.product_group} · {r.size || "—"} · {r.retail_price}{" "}
                    retail / {r.wholesale_price} wholesale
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
                        <AlertDialogTitle>
                          Delete this product?
                        </AlertDialogTitle>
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
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Product" : "Add Product"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Brand"
              value={form.brand}
              onChange={(v) => set("brand", v)}
              className="col-span-2"
            />
            <Field
              label="Size"
              value={form.size ?? ""}
              onChange={(v) => set("size", v)}
            />
            <Field
              label="Product Group"
              value={form.product_group}
              onChange={(v) => set("product_group", v)}
            />
            <NumField
              label="kcal/kg"
              value={form.kcal_kg}
              onChange={(v) => set("kcal_kg", v)}
            />
            <NumField
              label="kcal/cup"
              value={form.kcal_cup}
              onChange={(v) => set("kcal_cup", v)}
            />
            <NumField
              label="Chews/Container"
              value={form.chews_per_container}
              onChange={(v) => set("chews_per_container", v)}
            />
            <NumField
              label="Retail System Price (Food + Supplement)"
              value={form.retail_price}
              onChange={(v) => set("retail_price", v)}
            />
            <NumField
              label="Wholesale System Price (Food + Supplement)"
              value={form.wholesale_price}
              onChange={(v) => set("wholesale_price", v)}
            />
            <NumField
              label="Bag Weight (lbs)"
              value={form.bag_weight_lbs}
              onChange={(v) => set("bag_weight_lbs", v)}
            />
            <NumField
              label="Bag Price (Wholesale)"
              value={form.bag_price}
              onChange={(v) => set("bag_price", v)}
            />
            <NumField
              label="Bag Price (Retail)"
              value={form.bag_price_retail}
              onChange={(v) => set("bag_price_retail", v)}
            />
            <NumField
              label="System Price"
              value={form.system_price}
              onChange={(v) => set("system_price", v)}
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

function CompetitorBrandsAdmin() {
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

function Field({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label className="text-xs">{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  return (
    <div className={`space-y-1 ${className ?? ""}`}>
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        step="any"
        value={value}
        onChange={(e) =>
          onChange(e.target.value === "" ? 0 : parseFloat(e.target.value))
        }
      />
    </div>
  );
}
