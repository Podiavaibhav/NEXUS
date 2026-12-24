"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/shared/form-field";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Paginated, Product, PurchaseOrder, Supplier, Warehouse } from "@/lib/types";

const moneyPattern = /^\d+(\.\d{1,2})?$/;

const schema = z.object({
  supplier: z.string().min(1, "Select a supplier."),
  warehouse: z.string().min(1, "Select a warehouse."),
  expected_delivery_date: z.string().optional(),
  notes: z.string().max(2000, "Notes are too long.").optional(),
  items: z
    .array(
      z.object({
        product: z.string().min(1, "Select a product."),
        quantity: z.coerce.number().int("Use a whole number.").min(1, "At least 1."),
        unit_cost: z
          .string()
          .trim()
          .refine((value) => value === "" || moneyPattern.test(value), "Use up to 2 decimals, or leave blank."),
      }),
    )
    .min(1, "Add at least one product."),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

export function PurchaseOrderForm({
  orgId,
  purchaseOrder,
  presetSupplier,
}: {
  orgId: string;
  purchaseOrder?: PurchaseOrder;
  presetSupplier?: string;
}) {
  const { org } = useOrg();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const base = `/app/${org.slug}`;

  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      supplier: purchaseOrder?.supplier.id ?? presetSupplier ?? "",
      warehouse: purchaseOrder?.warehouse.id ?? "",
      expected_delivery_date: purchaseOrder?.expected_delivery_date ?? "",
      notes: purchaseOrder?.notes ?? "",
      items:
        purchaseOrder?.items.map((line) => ({
          product: line.product.id,
          quantity: line.quantity_ordered,
          unit_cost: line.unit_cost_snapshot,
        })) ?? [{ product: "", quantity: 1, unit_cost: "" }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const errors = form.formState.errors;

  const suppliers = useQuery({
    queryKey: ["suppliers", orgId, "all"],
    queryFn: () => api.get<Paginated<Supplier>>("/api/v1/suppliers/", orgId, { page_size: 100, ordering: "name" }),
  });
  const warehouses = useQuery({
    queryKey: ["warehouses", orgId, "all"],
    queryFn: () => api.get<Paginated<Warehouse>>("/api/v1/warehouses/", orgId, { page_size: 100, ordering: "name" }),
  });
  const products = useQuery({
    queryKey: ["products", orgId, "all"],
    queryFn: () => api.get<Paginated<Product>>("/api/v1/products/", orgId, { page_size: 100, ordering: "name" }),
  });

  if (suppliers.isLoading || warehouses.isLoading || products.isLoading) return <LoadingState rows={5} />;
  if (suppliers.isError || warehouses.isError || products.isError) {
    return <ErrorState message={errorMessage(suppliers.error ?? warehouses.error ?? products.error)} />;
  }

  const activeSuppliers = (suppliers.data?.results ?? []).filter((item) => item.is_active);
  const activeWarehouses = (warehouses.data?.results ?? []).filter((item) => item.is_active);
  const allProducts = products.data?.results ?? [];
  const selectableProducts = allProducts.filter((item) => item.is_active || purchaseOrder?.items.some((line) => line.product.id === item.id));

  const watchedItems = form.watch("items");
  const estimatedTotal = watchedItems.reduce((sum, line) => {
    const product = allProducts.find((item) => item.id === line.product);
    const quantity = Number(line.quantity) || 0;
    const cost = line.unit_cost && moneyPattern.test(line.unit_cost) ? Number(line.unit_cost) : Number(product?.cost_price ?? 0);
    return sum + cost * quantity;
  }, 0);

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const payload = {
      supplier: values.supplier,
      warehouse: values.warehouse,
      expected_delivery_date: values.expected_delivery_date ? values.expected_delivery_date : null,
      notes: values.notes ?? "",
      items: values.items.map((line) => ({
        product: line.product,
        quantity: line.quantity,
        unit_cost: line.unit_cost === "" ? null : line.unit_cost,
      })),
    };
    try {
      const saved = purchaseOrder
        ? await api.patch<PurchaseOrder>(`/api/v1/purchase-orders/${purchaseOrder.id}/`, payload, orgId)
        : await api.post<PurchaseOrder>("/api/v1/purchase-orders/", payload, orgId);
      toast.success(purchaseOrder ? "Purchase order updated." : "Draft purchase order created.");
      queryClient.invalidateQueries({ queryKey: ["purchase-orders", orgId] });
      queryClient.invalidateQueries({ queryKey: ["purchase-order", orgId, saved.id] });
      router.push(`${base}/procurement/${saved.id}`);
    } catch (error) {
      const serverErrors = fieldErrors(error);
      let mapped = false;
      for (const [field, messages] of Object.entries(serverErrors)) {
        if (field === "items" && Array.isArray(messages)) {
          messages.forEach((entry, index) => {
            if (entry && typeof entry === "object") {
              for (const [subField, subMessages] of Object.entries(entry as Record<string, unknown>)) {
                const first = Array.isArray(subMessages) ? subMessages[0] : undefined;
                if (typeof first === "string") {
                  form.setError(`items.${index}.${subField}` as "items.0.product", { message: first });
                  mapped = true;
                }
              }
            } else if (typeof entry === "string") {
              form.setError("items", { message: entry });
              mapped = true;
            }
          });
          continue;
        }
        const first = messages[0];
        if (first && typeof first === "string" && field in values) {
          form.setError(field as keyof FormValues, { message: first });
          mapped = true;
        }
      }
      if (!mapped) setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="text-base font-semibold">Purchase order details</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Supplier" required error={errors.supplier?.message}>
            <Select value={form.watch("supplier")} onValueChange={(value) => form.setValue("supplier", value, { shouldValidate: true })}>
              <SelectTrigger className="w-full" aria-label="Supplier">
                <SelectValue placeholder="Select a supplier" />
              </SelectTrigger>
              <SelectContent>
                {activeSuppliers.map((supplier) => (
                  <SelectItem key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Deliver to warehouse" required error={errors.warehouse?.message}>
            <Select value={form.watch("warehouse")} onValueChange={(value) => form.setValue("warehouse", value, { shouldValidate: true })}>
              <SelectTrigger className="w-full" aria-label="Deliver to warehouse">
                <SelectValue placeholder="Select a warehouse" />
              </SelectTrigger>
              <SelectContent>
                {activeWarehouses.map((warehouse) => (
                  <SelectItem key={warehouse.id} value={warehouse.id}>
                    {warehouse.name} ({warehouse.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Expected delivery date" htmlFor="po-expected" error={errors.expected_delivery_date?.message}>
            <Input id="po-expected" type="date" {...form.register("expected_delivery_date")} />
          </Field>
          <Field label="Notes" htmlFor="po-notes" error={errors.notes?.message} className="sm:col-span-3">
            <Textarea id="po-notes" rows={2} placeholder="Optional instructions for the supplier" {...form.register("notes")} />
          </Field>
        </div>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Items to order</h2>
            <p className="text-xs text-muted-foreground">Leave unit cost blank to use the product&apos;s current cost price ({org.currency_code}).</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => append({ product: "", quantity: 1, unit_cost: "" })}>
            <Plus className="size-3.5" /> Add line
          </Button>
        </div>
        {errors.items?.message ? <p className="text-xs text-red-600">{errors.items.message}</p> : null}
        <div className="space-y-3">
          {fields.map((field, index) => {
            const lineErrors = errors.items?.[index];
            return (
              <div key={field.id} className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-[1fr_120px_150px_auto] sm:items-start">
                <Field label={`Product ${index + 1}`} required error={lineErrors?.product?.message}>
                  <Select
                    value={watchedItems[index]?.product ?? ""}
                    onValueChange={(value) => form.setValue(`items.${index}.product`, value, { shouldValidate: true })}
                  >
                    <SelectTrigger className="w-full" aria-label={`Product for line ${index + 1}`}>
                      <SelectValue placeholder="Select a product" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectableProducts.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.name} · {product.sku}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Quantity" required error={lineErrors?.quantity?.message}>
                  <Input type="number" min={1} step={1} aria-label={`Quantity for line ${index + 1}`} {...form.register(`items.${index}.quantity`)} />
                </Field>
                <Field label="Unit cost" error={lineErrors?.unit_cost?.message}>
                  <Input inputMode="decimal" placeholder="Default cost" aria-label={`Unit cost for line ${index + 1}`} {...form.register(`items.${index}.unit_cost`)} />
                </Field>
                <div className="pt-0 sm:pt-6">
                  <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => remove(index)} disabled={fields.length === 1}>
                    <Trash2 className="size-3.5" /> Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between rounded-lg bg-muted/60 px-4 py-3 text-sm">
          <span>Estimated subtotal</span>
          <span className="text-base font-semibold tabular-nums">{formatMoney(estimatedTotal, org.currency_code)}</span>
        </div>
        <p className="text-xs text-muted-foreground">The server calculates the final subtotal from the unit costs you enter or the current product cost prices.</p>
      </div>

      {formError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving…" : purchaseOrder ? "Save changes" : "Create draft purchase order"}
        </Button>
        <Button type="button" variant="outline" asChild>
          <a href={purchaseOrder ? `${base}/procurement/${purchaseOrder.id}` : `${base}/procurement`}>Cancel</a>
        </Button>
      </div>
    </form>
  );
}
