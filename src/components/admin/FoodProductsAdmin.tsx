// Food products admin — one list entry per nutritional system, with a
// size slider in the edit popup. Shared system fields (brand, group, kcal)
// are shown once; each size has its own pricing block.

import { useEffect, useState, useCallback, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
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
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import {
  listFoodProducts,
  saveFoodProduct,
  deleteFoodProduct,
  type FoodProduct,
} from "@/lib/calculator-admin.functions";
import { Field, NumField } from "./calculator-form-fields";

export type SizeForm = {
  id?: string;
  size: string;
  retail_price: number;
  wholesale_price: number;
  bag_weight_lbs: number;
  bag_price: number;
  bag_price_retail: number;
  sort_order: number;
  chews_per_container: number;
};

export type GroupForm = {
  brand: string;
  product_group: string;
  kcal_kg: number;
  kcal_cup: number;
  sizes: SizeForm[];
};

function rowToSizeForm(r: FoodProduct): SizeForm {
  return {
    id: r.id,
    size: r.size ?? "",
    retail_price: r.retail_price,
    wholesale_price: r.wholesale_price,
    bag_weight_lbs: r.bag_weight_lbs,
    bag_price: r.bag_price,
    bag_price_retail: r.bag_price_retail,
    sort_order: r.sort_order,
    chews_per_container: r.chews_per_container,
  };
}

function emptySize(label = ""): SizeForm {
  return {
    size: label,
    retail_price: 0,
    wholesale_price: 0,
    bag_weight_lbs: 0,
    bag_price: 0,
    bag_price_retail: 0,
    sort_order: 0,
    chews_per_container: 0,
  };
}

function emptyGroup(): GroupForm {
  return {
    brand: "",
    product_group: "",
    kcal_kg: 0,
    kcal_cup: 0,
    sizes: [emptySize()],
  };
}

export function FoodProductsAdmin() {
  const list = useServerFn(listFoodProducts);
  const save = useServerFn(saveFoodProduct);
  const remove = useServerFn(deleteFoodProduct);
  const [rows, setRows] = useState<FoodProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [groupForm, setGroupForm] = useState<GroupForm | null>(null);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [activeSize, setActiveSize] = useState(0);

  // Group rows into product families: a food system and its companion
  // supplement share the same base key (companion_supplement_<base> → <base>).
  const families = useMemo(() => {
    const baseKey = (g: string) =>
      g.startsWith("companion_supplement_")
        ? g.slice("companion_supplement_".length)
        : g;
    const map = new Map<string, FoodProduct[]>();
    for (const r of rows) {
      const key = baseKey(r.product_group);
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([key, items]) => {
      const sorted = items.sort((a, b) => a.sort_order - b.sort_order);
      const food = sorted.find(
        (r) => !r.product_group.startsWith("companion_supplement_"),
      );
      return {
        key,
        label: food ? food.brand : sorted[0].brand,
        items: sorted,
        foodItems: sorted.filter(
          (r) => !r.product_group.startsWith("companion_supplement_"),
        ),
        supplementItems: sorted.filter((r) =>
          r.product_group.startsWith("companion_supplement_"),
        ),
      };
    });
  }, [rows]);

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

  const isEditing = groupForm?.sizes.some((s) => s.id) ?? false;

  function startNew() {
    setGroupForm(emptyGroup());
    setRemovedIds([]);
    setActiveSize(0);
    setOpen(true);
  }

  function startEditGroup(items: FoodProduct[]) {
    setGroupForm({
      brand: items[0].brand,
      product_group: items[0].product_group,
      kcal_kg: items[0].kcal_kg,
      kcal_cup: items[0].kcal_cup,
      sizes: items.map(rowToSizeForm),
    });
    setRemovedIds([]);
    setActiveSize(0);
    setOpen(true);
  }

  function addSize() {
    if (!groupForm) return;
    setGroupForm({
      ...groupForm,
      sizes: [...groupForm.sizes, emptySize()],
    });
    setActiveSize(groupForm.sizes.length);
  }

  function removeSize(index: number) {
    if (!groupForm) return;
    const size = groupForm.sizes[index];
    const next = groupForm.sizes.filter((_, i) => i !== index);
    setGroupForm({
      ...groupForm,
      sizes: next.length ? next : [emptySize()],
    });
    if (size.id) setRemovedIds((r) => [...r, size.id!]);
    setActiveSize((a) => Math.max(0, Math.min(a, next.length - 1)));
  }

  function setShared<K extends keyof GroupForm>(k: K, v: string | number) {
    setGroupForm((f) => (f ? { ...f, [k]: v } : f));
  }

  function setSizeField<K extends keyof SizeForm>(
    index: number,
    k: K,
    v: string | number,
  ) {
    setGroupForm((f) => {
      if (!f) return f;
      const sizes = f.sizes.map((s, i) => (i === index ? { ...s, [k]: v } : s));
      return { ...f, sizes };
    });
  }

  async function submit() {
    if (!groupForm) return;
    try {
      for (const id of removedIds) {
        await remove({ data: { id } });
      }
      for (const s of groupForm.sizes) {
        const payload = {
          ...(s.id ? { id: s.id } : {}),
          brand: groupForm.brand,
          size: s.size || null,
          product_group: groupForm.product_group,
          kcal_kg: groupForm.kcal_kg,
          kcal_cup: groupForm.kcal_cup,
          chews_per_container: s.chews_per_container,
          retail_price: s.retail_price,
          wholesale_price: s.wholesale_price,
          bag_weight_lbs: s.bag_weight_lbs,
          bag_price: s.bag_price,
          bag_price_retail: s.bag_price_retail,
          sort_order: s.sort_order,
        };
        await save({ data: payload });
      }
      toast.success("Product saved.");
      setOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed.");
    }
  }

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
          <div className="max-h-[420px] overflow-y-auto pr-1">
            <Accordion type="multiple" className="w-full">
              {families.map(({ key, label, foodItems, supplementItems }) => (
                <AccordionItem
                  key={key}
                  value={key}
                  className="rounded-lg border border-border/60 px-2 first:rounded-t-md last:rounded-b-md [&[data-state=open]]:bg-muted/30"
                >
                  <AccordionTrigger className="py-3 text-sm hover:no-underline">
                    <span className="flex min-w-0 items-center gap-2 text-left">
                      <span className="truncate font-medium">{label}</span>
                      <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {foodItems.length + supplementItems.length} rows
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2">
                    {foodItems.length > 0 && (
                      <ProductGroupBlock
                        title="Food System"
                        items={foodItems}
                        onEdit={startEditGroup}
                        onDelete={async (items) => {
                          for (const i of items)
                            await remove({ data: { id: i.id } });
                          toast.success("Deleted.");
                          await refresh();
                        }}
                      />
                    )}
                    {supplementItems.length > 0 && (
                      <ProductGroupBlock
                        title="Companion Supplement"
                        items={supplementItems}
                        onEdit={startEditGroup}
                        onDelete={async (items) => {
                          for (const i of items)
                            await remove({ data: { id: i.id } });
                          toast.success("Deleted.");
                          await refresh();
                        }}
                      />
                    )}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Edit Product" : "Add Product"}
            </DialogTitle>
          </DialogHeader>
          {groupForm && (
            <ProductEditBody
              groupForm={groupForm}
              activeSize={activeSize}
              isEditing={isEditing}
              onShared={setShared}
              onSizeField={setSizeField}
              onActiveSize={setActiveSize}
              onAddSize={addSize}
              onRemoveSize={removeSize}
            />
          )}
          <DialogFooter>
            <Button onClick={submit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function ProductEditBody({
  groupForm,
  activeSize,
  isEditing,
  onShared,
  onSizeField,
  onActiveSize,
  onAddSize,
  onRemoveSize,
}: {
  groupForm: GroupForm;
  activeSize: number;
  isEditing: boolean;
  onShared: <K extends keyof GroupForm>(k: K, v: string | number) => void;
  onSizeField: <K extends keyof SizeForm>(
    index: number,
    k: K,
    v: string | number,
  ) => void;
  onActiveSize: (n: number) => void;
  onAddSize: () => void;
  onRemoveSize: (index: number) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Brand"
          value={groupForm.brand}
          onChange={(v) => onShared("brand", v)}
          className="col-span-2"
        />
        <Field
          label="Product Group"
          value={groupForm.product_group}
          onChange={(v) => onShared("product_group", v)}
          className="col-span-2"
        />
        <NumField
          label="kcal/kg"
          value={groupForm.kcal_kg}
          onChange={(v) => onShared("kcal_kg", v)}
        />
        <NumField
          label="kcal/cup"
          value={groupForm.kcal_cup}
          onChange={(v) => onShared("kcal_cup", v)}
        />
      </div>

      <div className="flex items-center gap-2 border-t border-border/60 pt-3">
        <Button
          variant="outline"
          size="icon"
          onClick={() => onActiveSize(Math.max(0, activeSize - 1))}
          disabled={activeSize === 0}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex flex-1 gap-1 overflow-x-auto">
          {groupForm.sizes.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onActiveSize(i)}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors",
                i === activeSize
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-muted/80",
              )}
            >
              {s.size || `Size ${i + 1}`}
            </button>
          ))}
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() =>
            onActiveSize(Math.min(groupForm.sizes.length - 1, activeSize + 1))
          }
          disabled={activeSize === groupForm.sizes.length - 1}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onAddSize}
          className="gap-1"
        >
          <Plus className="h-3.5 w-3.5" /> Size
        </Button>
      </div>

      {groupForm.sizes[activeSize] && (
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Size Label"
            value={groupForm.sizes[activeSize].size}
            onChange={(v) => onSizeField(activeSize, "size", v)}
          />
          <NumField
            label="Sort Order"
            value={groupForm.sizes[activeSize].sort_order}
            onChange={(v) => onSizeField(activeSize, "sort_order", v)}
          />
          <NumField
            label="Retail System Price"
            value={groupForm.sizes[activeSize].retail_price}
            onChange={(v) => onSizeField(activeSize, "retail_price", v)}
          />
          <NumField
            label="Wholesale System Price"
            value={groupForm.sizes[activeSize].wholesale_price}
            onChange={(v) => onSizeField(activeSize, "wholesale_price", v)}
          />
          <NumField
            label="Bag Weight (lbs)"
            value={groupForm.sizes[activeSize].bag_weight_lbs}
            onChange={(v) => onSizeField(activeSize, "bag_weight_lbs", v)}
          />
          <NumField
            label="Bag Price (Wholesale)"
            value={groupForm.sizes[activeSize].bag_price}
            onChange={(v) => onSizeField(activeSize, "bag_price", v)}
          />
          <NumField
            label="Bag Price (Retail)"
            value={groupForm.sizes[activeSize].bag_price_retail}
            onChange={(v) => onSizeField(activeSize, "bag_price_retail", v)}
          />
          <NumField
            label="Chews/Container"
            value={groupForm.sizes[activeSize].chews_per_container}
            onChange={(v) => onSizeField(activeSize, "chews_per_container", v)}
          />
        </div>
      )}

      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-destructive"
          onClick={() => onRemoveSize(activeSize)}
        >
          <Trash2 className="h-3.5 w-3.5" /> Remove this size
        </Button>
      </div>
    </>
  );
}

function ProductGroupBlock({
  title,
  items,
  onEdit,
  onDelete,
}: {
  title: string;
  items: FoodProduct[];
  onEdit: (items: FoodProduct[]) => void;
  onDelete: (items: FoodProduct[]) => Promise<void>;
}) {
  return (
    <div className="rounded-md border border-border/40 bg-background/40 p-2">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="flex items-center justify-between gap-2 text-sm">
        <div className="min-w-0">
          <p className="truncate font-medium">{items[0].brand}</p>
          <p className="text-xs text-muted-foreground">
            {items[0].product_group} ·{" "}
            {items.map((i) => i.size || "—").join(" / ")}
          </p>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => onEdit(items)}>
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
                <AlertDialogTitle>Delete this product?</AlertDialogTitle>
                <AlertDialogDescription>
                  Deletes all sizes for this system. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    try {
                      await onDelete(items);
                    } catch (e) {
                      toast.error(
                        e instanceof Error ? e.message : "Delete failed.",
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
    </div>
  );
}
