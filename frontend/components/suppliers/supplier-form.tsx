"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useOrg } from "@/lib/org";
import type { Supplier } from "@/lib/types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const schema = z.object({
  name: z.string().trim().min(2, "Enter the supplier name."),
  contact_name: z.string().trim().max(160).optional(),
  email: z
    .string()
    .trim()
    .refine((value) => value === "" || emailPattern.test(value), "Enter a valid email address."),
  phone: z.string().trim().max(40, "Phone number is too long.").optional(),
  address: z.string().max(2000).optional(),
  notes: z.string().max(4000).optional(),
  is_active: z.boolean(),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

export function SupplierForm({ orgId, supplier }: { orgId: string; supplier?: Supplier }) {
  const router = useRouter();
  const { org } = useOrg();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: supplier?.name ?? "",
      contact_name: supplier?.contact_name ?? "",
      email: supplier?.email ?? "",
      phone: supplier?.phone ?? "",
      address: supplier?.address ?? "",
      notes: supplier?.notes ?? "",
      is_active: supplier?.is_active ?? true,
    },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const payload = {
      name: values.name,
      contact_name: values.contact_name ?? "",
      email: values.email,
      phone: values.phone ?? "",
      address: values.address ?? "",
      notes: values.notes ?? "",
      is_active: values.is_active,
    };
    try {
      const saved = supplier
        ? await api.patch<Supplier>(`/api/v1/suppliers/${supplier.id}/`, payload, orgId)
        : await api.post<Supplier>("/api/v1/suppliers/", payload, orgId);
      toast.success(supplier ? "Supplier updated." : "Supplier created.");
      router.push(`/app/${org.slug}/suppliers/${saved.id}`);
    } catch (error) {
      const serverErrors = fieldErrors(error);
      let mapped = false;
      for (const [field, messages] of Object.entries(serverErrors)) {
        if (messages[0] && field in values) {
          form.setError(field as keyof FormValues, { message: messages[0] });
          mapped = true;
        }
      }
      if (!mapped) setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-4 rounded-xl border bg-card p-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Supplier name" htmlFor="supplier-name" required error={errors.name?.message}>
          <Input id="supplier-name" placeholder="Northwind Traders" {...form.register("name")} />
        </Field>
        <Field label="Contact person" htmlFor="supplier-contact" error={errors.contact_name?.message}>
          <Input id="supplier-contact" placeholder="Rahul Mehta" {...form.register("contact_name")} />
        </Field>
        <Field label="Email" htmlFor="supplier-email" error={errors.email?.message}>
          <Input id="supplier-email" type="email" placeholder="orders@northwind.example" {...form.register("email")} />
        </Field>
        <Field label="Phone" htmlFor="supplier-phone" error={errors.phone?.message}>
          <Input id="supplier-phone" placeholder="+91 22 5550 0100" {...form.register("phone")} />
        </Field>
        <Field label="Address" htmlFor="supplier-address" error={errors.address?.message} className="sm:col-span-2">
          <Textarea id="supplier-address" rows={2} placeholder="Warehouse or office address" {...form.register("address")} />
        </Field>
        <Field label="Notes" htmlFor="supplier-notes" error={errors.notes?.message} className="sm:col-span-2">
          <Textarea id="supplier-notes" rows={3} placeholder="Payment terms, lead times…" {...form.register("notes")} />
        </Field>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
        <div>
          <p className="text-sm font-medium">Active supplier</p>
          <p className="text-xs text-muted-foreground">Inactive suppliers cannot be used on new purchase orders.</p>
        </div>
        <Switch
          checked={form.watch("is_active")}
          onCheckedChange={(checked) => form.setValue("is_active", checked)}
          aria-label="Active supplier"
        />
      </div>
      {formError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving…" : supplier ? "Save changes" : "Create supplier"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
