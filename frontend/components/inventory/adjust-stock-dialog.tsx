"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SlidersHorizontal } from "lucide-react";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage, fieldErrors, newIdempotencyKey } from "@/lib/api";
import type { Product, Warehouse } from "@/lib/types";

const schema = z.object({
  warehouse: z.string().min(1, "Select a warehouse."),
  product: z.string().min(1, "Select a product."),
  movement_type: z.enum(["OPENING", "ADJUSTMENT_IN", "ADJUSTMENT_OUT"]),
  quantity: z.coerce.number().int("Use a whole number.").min(1, "Quantity must be at least 1."),
  reason: z.string().trim().min(3, "Give a short reason (at least 3 characters).").max(255),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

export function AdjustStockDialog({
  orgId,
  warehouses,
  products,
}: {
  orgId: string;
  warehouses: Warehouse[];
  products: Product[];
}) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: { warehouse: "", product: "", movement_type: "OPENING", quantity: 1, reason: "" },
  });

  const adjust = useMutation({
    mutationFn: (values: ParsedValues) =>
      api.post("/api/v1/inventory/adjustments/", values, orgId, { "Idempotency-Key": newIdempotencyKey() }),
    onSuccess: () => {
      toast.success("Stock adjusted.");
      queryClient.invalidateQueries({ queryKey: ["inventory", orgId] });
      queryClient.invalidateQueries({ queryKey: ["movements", orgId] });
      queryClient.invalidateQueries({ queryKey: ["analytics", orgId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", orgId] });
      setOpen(false);
      form.reset({ warehouse: "", product: "", movement_type: "OPENING", quantity: 1, reason: "" });
    },
    onError: (error) => {
      const errors = fieldErrors(error);
      for (const [field, messages] of Object.entries(errors)) {
        if (messages[0]) form.setError(field as keyof FormValues, { message: messages[0] });
      }
      toast.error(errorMessage(error));
    },
  });

  return (
    <>
      <Button className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" onClick={() => setOpen(true)}>
        <SlidersHorizontal className="size-4" /> Adjust stock
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust stock</DialogTitle>
            <DialogDescription>
              Record opening stock, or correct stock up or down. Each adjustment writes to the movement ledger.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((values) => adjust.mutate(values))} className="space-y-4" noValidate>
            <Field label="Warehouse" required error={form.formState.errors.warehouse?.message}>
              <Select
                value={form.watch("warehouse")}
                onValueChange={(value) => form.setValue("warehouse", value, { shouldValidate: true })}
              >
                <SelectTrigger className="w-full" aria-label="Warehouse">
                  <SelectValue placeholder="Select a warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((warehouse) => (
                    <SelectItem key={warehouse.id} value={warehouse.id}>
                      {warehouse.name} ({warehouse.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Product" required error={form.formState.errors.product?.message}>
              <Select
                value={form.watch("product")}
                onValueChange={(value) => form.setValue("product", value, { shouldValidate: true })}
              >
                <SelectTrigger className="w-full" aria-label="Product">
                  <SelectValue placeholder="Select a product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} · {product.sku}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Adjustment type" required error={form.formState.errors.movement_type?.message}>
                <Select
                  value={form.watch("movement_type")}
                  onValueChange={(value) =>
                    form.setValue("movement_type", value as FormValues["movement_type"], { shouldValidate: true })
                  }
                >
                  <SelectTrigger className="w-full" aria-label="Adjustment type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OPENING">Opening stock</SelectItem>
                    <SelectItem value="ADJUSTMENT_IN">Adjustment in (+)</SelectItem>
                    <SelectItem value="ADJUSTMENT_OUT">Adjustment out (−)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Quantity" htmlFor="adjust-quantity" required error={form.formState.errors.quantity?.message}>
                <Input id="adjust-quantity" type="number" min={1} step={1} {...form.register("quantity")} />
              </Field>
            </div>
            <Field label="Reason" htmlFor="adjust-reason" required error={form.formState.errors.reason?.message}>
              <Input id="adjust-reason" placeholder="Opening stock, stock count correction, damaged units…" {...form.register("reason")} />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={adjust.isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={adjust.isPending}>
                {adjust.isPending ? "Saving…" : "Post adjustment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
