"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShoppingCart, Trash2, Users, Warehouse as WarehouseIcon } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Field } from "@/components/shared/form-field";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Customer, InventoryBalance, Order, Paginated, Product, Warehouse } from "@/lib/types";

const schema = z.object({
  customer: z.string().min(1, "Select a customer."),
  warehouse: z.string().min(1, "Select a warehouse."),
  notes: z.string().max(2000, "Notes are too long.").optional(),
  items: z
    .array(
      z.object({
        product: z.string().min(1, "Select a product."),
        quantity: z.coerce.number().int("Use a whole number.").min(1, "At least 1."),
      }),
    )
    .min(1, "Add at least one product."),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

function NewOrderContent() {
  const { org } = useOrg();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const base = `/app/${org.slug}`;
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customer: searchParams.get("customer") ?? "",
      warehouse: "",
      notes: "",
      items: [{ product: "", quantity: 1 }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const errors = form.formState.errors;
  const selectedWarehouse = form.watch("warehouse");

  const customers = useQuery({
    queryKey: ["customers", org.id, "all"],
    queryFn: () => api.get<Paginated<Customer>>("/api/v1/customers/", org.id, { page_size: 100, ordering: "name" }),
  });
  const warehouses = useQuery({
    queryKey: ["warehouses", org.id, "all"],
    queryFn: () => api.get<Paginated<Warehouse>>("/api/v1/warehouses/", org.id, { page_size: 100, ordering: "name" }),
  });
  const products = useQuery({
    queryKey: ["products", org.id, "all-active"],
    queryFn: () =>
      api.get<Paginated<Product>>("/api/v1/products/", org.id, { page_size: 100, ordering: "name", is_active: true }),
  });
  const stock = useQuery({
    queryKey: ["inventory", org.id, "order-new", selectedWarehouse],
    queryFn: () =>
      api.get<Paginated<InventoryBalance>>("/api/v1/inventory/", org.id, {
        warehouse: selectedWarehouse,
        page_size: 100,
      }),
    enabled: Boolean(selectedWarehouse),
  });

  const stockFor = (productId: string) =>
    stock.data?.results.find((row) => row.product.id === productId)?.available_quantity;

  const activeWarehouses = (warehouses.data?.results ?? []).filter((item) => item.is_active);
  const activeProducts = (products.data?.results ?? []).filter((item) => item.is_active);

  const watchedItems = form.watch("items");
  const estimatedSubtotal = watchedItems.reduce((sum, line) => {
    const product = activeProducts.find((item) => item.id === line.product);
    const quantity = Number(line.quantity) || 0;
    return sum + (product ? Number(product.selling_price) * quantity : 0);
  }, 0);

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const order = await api.post<Order>(
        "/api/v1/orders/",
        {
          customer: values.customer,
          warehouse: values.warehouse,
          notes: values.notes ?? "",
          items: values.items.map((line) => ({ product: line.product, quantity: line.quantity })),
        },
        org.id,
      );
      toast.success(`Order ${order.order_number} created. Stock is reserved.`);
      queryClient.invalidateQueries({ queryKey: ["orders", org.id] });
      queryClient.invalidateQueries({ queryKey: ["inventory", org.id] });
      queryClient.invalidateQueries({ queryKey: ["movements", org.id] });
      queryClient.invalidateQueries({ queryKey: ["analytics", org.id] });
      router.push(`${base}/orders/${order.id}`);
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
        if (first && typeof first === "string" && (field in values || field === "items")) {
          form.setError(field as keyof FormValues, { message: first });
          mapped = true;
        }
      }
      if (!mapped) setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    }
  });

  const masterLoading = customers.isLoading || warehouses.isLoading || products.isLoading;
  const masterError = customers.error ?? warehouses.error ?? products.error;

  if (masterLoading) return <LoadingState rows={6} />;
  if (masterError) {
    return (
      <ErrorState
        message={errorMessage(masterError)}
        onRetry={() => {
          customers.refetch();
          warehouses.refetch();
          products.refetch();
        }}
      />
    );
  }

  if ((customers.data?.results.length ?? 0) === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Add a customer first"
        description="Orders need a customer. Create one, then come back to place the order."
        action={
          <Button asChild size="sm">
            <Link href={`${base}/customers/new`}>Add customer</Link>
          </Button>
        }
      />
    );
  }
  if (activeWarehouses.length === 0) {
    return (
      <EmptyState
        icon={WarehouseIcon}
        title="Add an active warehouse first"
        description="Stock is reserved from a warehouse. Add one, then create the order."
        action={
          <Button asChild size="sm">
            <Link href={`${base}/warehouses`}>Open warehouses</Link>
          </Button>
        }
      />
    );
  }
  if (activeProducts.length === 0) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title="Add an active product first"
        description="Orders need at least one active product."
        action={
          <Button asChild size="sm">
            <Link href={`${base}/products/new`}>Add product</Link>
          </Button>
        }
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="text-base font-semibold">Order details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer" required error={errors.customer?.message}>
            <Select
              value={form.watch("customer")}
              onValueChange={(value) => form.setValue("customer", value, { shouldValidate: true })}
            >
              <SelectTrigger className="w-full" aria-label="Customer">
                <SelectValue placeholder="Select a customer" />
              </SelectTrigger>
              <SelectContent>
                {customers.data?.results.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.email ? ` · ${customer.email}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Fulfil from warehouse" required error={errors.warehouse?.message} hint="Stock is reserved in this warehouse.">
            <Select
              value={form.watch("warehouse")}
              onValueChange={(value) => form.setValue("warehouse", value, { shouldValidate: true })}
            >
              <SelectTrigger className="w-full" aria-label="Fulfil from warehouse">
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
          <Field label="Notes" htmlFor="order-notes" error={errors.notes?.message} className="sm:col-span-2">
            <Textarea id="order-notes" rows={2} placeholder="Optional instructions for this order" {...form.register("notes")} />
          </Field>
        </div>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Products</h2>
            <p className="text-xs text-muted-foreground">Prices come from the current catalogue. Order items keep a snapshot.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => append({ product: "", quantity: 1 })}>
            <Plus className="size-3.5" /> Add line
          </Button>
        </div>
        {errors.items?.message ? <p className="text-xs text-red-600">{errors.items.message}</p> : null}
        <div className="space-y-3">
          {fields.map((field, index) => {
            const lineErrors = errors.items?.[index];
            const productId = watchedItems[index]?.product ?? "";
            const product = activeProducts.find((item) => item.id === productId);
            const available = productId ? stockFor(productId) : undefined;
            const quantity = Number(watchedItems[index]?.quantity) || 0;
            const exceeds = available !== undefined && quantity > available;
            return (
              <div key={field.id} className="rounded-lg border bg-muted/20 p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-start">
                  <Field label={`Product ${index + 1}`} required error={lineErrors?.product?.message}>
                    <Select
                      value={productId}
                      onValueChange={(value) => form.setValue(`items.${index}.product`, value, { shouldValidate: true })}
                    >
                      <SelectTrigger className="w-full" aria-label={`Product for line ${index + 1}`}>
                        <SelectValue placeholder="Select a product" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeProducts.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name} · {item.sku} · {formatMoney(item.selling_price, org.currency_code)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Quantity" required error={lineErrors?.quantity?.message}>
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      aria-label={`Quantity for line ${index + 1}`}
                      {...form.register(`items.${index}.quantity`)}
                    />
                  </Field>
                  <div className="pt-0 sm:pt-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                    >
                      <Trash2 className="size-3.5" /> Remove
                    </Button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {product ? (
                    <span>
                      Line total: <span className="font-medium text-foreground">{formatMoney(Number(product.selling_price) * quantity, org.currency_code)}</span>
                    </span>
                  ) : null}
                  {productId ? (
                    available === undefined ? (
                      <span>Select a warehouse to see available stock.</span>
                    ) : (
                      <span className={exceeds ? "font-medium text-red-600" : undefined}>
                        {exceeds
                          ? `Only ${available} available in this warehouse.`
                          : `${available} available in the selected warehouse.`}
                      </span>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between rounded-lg bg-muted/60 px-4 py-3 text-sm">
          <span>Estimated subtotal</span>
          <span className="text-base font-semibold tabular-nums">{formatMoney(estimatedSubtotal, org.currency_code)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          The server calculates the final totals when the order is created. Creating the order reserves stock and starts the payment flow.
        </p>
      </div>

      {formError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Creating order…" : "Create order"}
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href={`${base}/orders`}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}

export default function NewOrderPage() {
  const { org } = useOrg();
  const base = `/app/${org.slug}`;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Create order"
        description="Pick a customer, a warehouse and products. Stock is reserved atomically when the order is created."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/orders`}>Back to orders</Link>
          </Button>
        }
      />
      <Suspense fallback={<LoadingState rows={6} />}>
        <NewOrderContent />
      </Suspense>
    </div>
  );
}
