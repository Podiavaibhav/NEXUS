"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Warehouse as WarehouseIcon } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Field } from "@/components/shared/form-field";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Paginated, Warehouse } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a warehouse name."),
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,24}$/, "Use 2–24 letters, digits, hyphens or underscores."),
  line1: z.string().trim().min(3, "Enter the street address."),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, "Enter the city."),
  state: z.string().trim().min(2, "Enter the state or region."),
  postal_code: z.string().trim().min(2, "Enter the postal code."),
  country: z.string().trim().min(2, "Enter the country."),
  is_active: z.boolean(),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

const emptyValues: FormValues = {
  name: "",
  code: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "India",
  is_active: true,
};

export default function WarehousesPage() {
  const { org, can } = useOrg();
  const queryClient = useQueryClient();
  const canManage = can(MANAGEMENT_ROLES);
  const base = `/app/${org.slug}`;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);

  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  });

  const warehouses = useQuery({
    queryKey: ["warehouses", org.id, "all"],
    queryFn: () => api.get<Paginated<Warehouse>>("/api/v1/warehouses/", org.id, { page_size: 100, ordering: "name" }),
  });

  const save = useMutation({
    mutationFn: (values: ParsedValues) => {
      if (values.code.toUpperCase() === values.code.trim()) {
        // Server normalises to upper case as well; nothing else to do here.
      }
      return editing
        ? api.patch<Warehouse>(`/api/v1/warehouses/${editing.id}/`, values, org.id)
        : api.post<Warehouse>("/api/v1/warehouses/", values, org.id);
    },
    onSuccess: () => {
      toast.success(editing ? "Warehouse updated." : "Warehouse created.");
      queryClient.invalidateQueries({ queryKey: ["warehouses", org.id] });
      setOpen(false);
      setEditing(null);
    },
    onError: (error) => {
      const errors = fieldErrors(error);
      for (const [field, messages] of Object.entries(errors)) {
        if (messages[0] && field in emptyValues) {
          form.setError(field as keyof FormValues, { message: messages[0] });
        }
      }
      toast.error(errorMessage(error));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/warehouses/${id}/`, org.id),
    onSuccess: () => {
      toast.success("Warehouse deleted.");
      queryClient.invalidateQueries({ queryKey: ["warehouses", org.id] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const openCreate = () => {
    setEditing(null);
    form.reset(emptyValues);
    setOpen(true);
  };
  const openEdit = (warehouse: Warehouse) => {
    setEditing(warehouse);
    form.reset({
      name: warehouse.name,
      code: warehouse.code,
      line1: warehouse.line1,
      line2: warehouse.line2,
      city: warehouse.city,
      state: warehouse.state,
      postal_code: warehouse.postal_code,
      country: warehouse.country,
      is_active: warehouse.is_active,
    });
    setOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Warehouses"
        description="Locations that hold stock for this workspace."
        actions={
          canManage ? (
            <Button className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" onClick={openCreate}>
              <Plus className="size-4" /> Add warehouse
            </Button>
          ) : undefined
        }
      />

      {warehouses.isLoading ? (
        <LoadingState rows={4} />
      ) : warehouses.isError ? (
        <ErrorState message={errorMessage(warehouses.error)} onRetry={() => warehouses.refetch()} />
      ) : (warehouses.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={WarehouseIcon}
          title="No warehouses yet"
          description="Add a warehouse so you can hold stock and fulfil orders."
          action={canManage ? <Button size="sm" onClick={openCreate}>Add warehouse</Button> : undefined}
        />
      ) : (
        <DataTable>
          <TableHeader>
            <TableRow>
              <TableHead>Warehouse</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {warehouses.data?.results.map((warehouse) => (
              <TableRow key={warehouse.id}>
                <TableCell>
                  <Link href={`${base}/warehouses/${warehouse.id}`} className="font-medium hover:text-[var(--brand)]">
                    {warehouse.name}
                  </Link>
                  <p className="font-mono text-xs text-muted-foreground">{warehouse.code}</p>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {[warehouse.line1, warehouse.city, warehouse.state, warehouse.postal_code, warehouse.country].filter(Boolean).join(", ")}
                </TableCell>
                <TableCell>
                  <StatusBadge label={warehouse.is_active ? "Active" : "Inactive"} tone={warehouse.is_active ? "success" : "neutral"} />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1.5">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`${base}/warehouses/${warehouse.id}`}>View</Link>
                    </Button>
                    {canManage ? (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(warehouse)}>
                          <Pencil className="size-3.5" /> Edit
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button variant="ghost" size="sm" className="text-red-600">
                              <Trash2 className="size-3.5" /> Delete
                            </Button>
                          }
                          title={`Delete ${warehouse.name}?`}
                          description="This works only when the warehouse has no stock records or orders. Set it inactive instead to keep history."
                          confirmLabel="Delete warehouse"
                          destructive
                          onConfirm={() => remove.mutateAsync(warehouse.id)}
                        />
                      </>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit warehouse" : "Add warehouse"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={form.handleSubmit((values) => save.mutate(values))} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="wh-name" required error={form.formState.errors.name?.message} className="sm:col-span-2">
                <Input id="wh-name" placeholder="Mumbai Central" {...form.register("name")} />
              </Field>
              <Field label="Code" htmlFor="wh-code" required error={form.formState.errors.code?.message} hint="Short unique code, e.g. MUM-01.">
                <Input id="wh-code" placeholder="MUM-01" className="uppercase" {...form.register("code")} />
              </Field>
              <Field label="Country" htmlFor="wh-country" required error={form.formState.errors.country?.message}>
                <Input id="wh-country" {...form.register("country")} />
              </Field>
              <Field label="Address line 1" htmlFor="wh-line1" required error={form.formState.errors.line1?.message} className="sm:col-span-2">
                <Input id="wh-line1" placeholder="Street and building" {...form.register("line1")} />
              </Field>
              <Field label="Address line 2" htmlFor="wh-line2" error={form.formState.errors.line2?.message} className="sm:col-span-2">
                <Input id="wh-line2" placeholder="Optional" {...form.register("line2")} />
              </Field>
              <Field label="City" htmlFor="wh-city" required error={form.formState.errors.city?.message}>
                <Input id="wh-city" {...form.register("city")} />
              </Field>
              <Field label="State / region" htmlFor="wh-state" required error={form.formState.errors.state?.message}>
                <Input id="wh-state" {...form.register("state")} />
              </Field>
              <Field label="Postal code" htmlFor="wh-postal" required error={form.formState.errors.postal_code?.message}>
                <Input id="wh-postal" {...form.register("postal_code")} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--brand)]" {...form.register("is_active")} />
              Active warehouse
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Saving…" : editing ? "Save changes" : "Create warehouse"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
