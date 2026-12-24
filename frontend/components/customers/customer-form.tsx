"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useOrg } from "@/lib/org";
import type { Customer } from "@/lib/types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const optionalEmail = z
  .string()
  .trim()
  .refine((value) => value === "" || emailPattern.test(value), "Enter a valid email address.");

const addressSchema = z.object({
  address_type: z.enum(["SHIPPING", "BILLING"]),
  line1: z.string().trim().min(3, "Enter the street address."),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, "Enter the city."),
  state: z.string().trim().optional(),
  postal_code: z.string().trim().optional(),
  country: z.string().trim().min(2, "Enter the country."),
  is_default: z.boolean(),
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter the customer name."),
  email: optionalEmail,
  phone: z.string().trim().max(40, "Phone number is too long.").optional(),
  notes: z.string().max(4000, "Notes are too long.").optional(),
  addresses: z.array(addressSchema).max(10, "Use up to 10 addresses."),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

export function CustomerForm({ orgId, customer }: { orgId: string; customer?: Customer }) {
  const router = useRouter();
  const { org } = useOrg();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: customer?.name ?? "",
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
      notes: customer?.notes ?? "",
      addresses:
        customer?.addresses.map((address) => ({
          address_type: address.address_type,
          line1: address.line1,
          line2: address.line2 ?? "",
          city: address.city,
          state: address.state ?? "",
          postal_code: address.postal_code ?? "",
          country: address.country || "India",
          is_default: address.is_default,
        })) ?? [],
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "addresses" });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const payload = {
      name: values.name,
      email: values.email,
      phone: values.phone ?? "",
      notes: values.notes ?? "",
      addresses: values.addresses.map((address) => ({
        address_type: address.address_type,
        line1: address.line1,
        line2: address.line2 ?? "",
        city: address.city,
        state: address.state ?? "",
        postal_code: address.postal_code ?? "",
        country: address.country,
        is_default: address.is_default,
      })),
    };
    try {
      const saved = customer
        ? await api.patch<Customer>(`/api/v1/customers/${customer.id}/`, payload, orgId)
        : await api.post<Customer>("/api/v1/customers/", payload, orgId);
      toast.success(customer ? "Customer updated." : "Customer created.");
      router.push(`/app/${org.slug}/customers/${saved.id}`);
    } catch (error) {
      const serverErrors = fieldErrors(error);
      let mapped = false;
      for (const [field, messages] of Object.entries(serverErrors)) {
        if (messages[0] && (field in values || field === "addresses")) {
          form.setError(field as keyof FormValues, { message: messages[0] });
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
        <h2 className="text-base font-semibold">Customer details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="customer-name" required error={errors.name?.message}>
            <Input id="customer-name" placeholder="Ananya Sharma" {...form.register("name")} />
          </Field>
          <Field label="Email" htmlFor="customer-email" error={errors.email?.message}>
            <Input id="customer-email" type="email" placeholder="ananya@example.com" {...form.register("email")} />
          </Field>
          <Field label="Phone" htmlFor="customer-phone" error={errors.phone?.message}>
            <Input id="customer-phone" placeholder="+91 98765 43210" {...form.register("phone")} />
          </Field>
          <Field label="Notes" htmlFor="customer-notes" error={errors.notes?.message} className="sm:col-span-2">
            <Textarea id="customer-notes" rows={3} placeholder="Delivery preferences, account details…" {...form.register("notes")} />
          </Field>
        </div>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Addresses</h2>
            <p className="text-xs text-muted-foreground">Optional shipping and billing addresses.</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              append({
                address_type: "SHIPPING",
                line1: "",
                line2: "",
                city: "",
                state: "",
                postal_code: "",
                country: "India",
                is_default: fields.length === 0,
              })
            }
          >
            <Plus className="size-3.5" /> Add address
          </Button>
        </div>
        {errors.addresses?.message ? <p className="text-xs text-red-600">{errors.addresses.message}</p> : null}
        {fields.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No addresses added.
          </p>
        ) : (
          <div className="space-y-4">
            {fields.map((field, index) => {
              const itemErrors = errors.addresses?.[index];
              return (
                <div key={field.id} className="space-y-3 rounded-lg border bg-muted/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">Address {index + 1}</p>
                    <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => remove(index)}>
                      <Trash2 className="size-3.5" /> Remove
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Type" error={itemErrors?.address_type?.message}>
                      <Select
                        value={form.watch(`addresses.${index}.address_type`)}
                        onValueChange={(value) =>
                          form.setValue(`addresses.${index}.address_type`, value as "SHIPPING" | "BILLING", { shouldValidate: true })
                        }
                      >
                        <SelectTrigger className="w-full" aria-label={`Address type ${index + 1}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SHIPPING">Shipping</SelectItem>
                          <SelectItem value="BILLING">Billing</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Street address" required error={itemErrors?.line1?.message}>
                      <Input placeholder="42 MG Road" {...form.register(`addresses.${index}.line1`)} />
                    </Field>
                    <Field label="Apartment, suite (optional)" error={itemErrors?.line2?.message}>
                      <Input {...form.register(`addresses.${index}.line2`)} />
                    </Field>
                    <Field label="City" required error={itemErrors?.city?.message}>
                      <Input {...form.register(`addresses.${index}.city`)} />
                    </Field>
                    <Field label="State / region" error={itemErrors?.state?.message}>
                      <Input {...form.register(`addresses.${index}.state`)} />
                    </Field>
                    <Field label="Postal code" error={itemErrors?.postal_code?.message}>
                      <Input {...form.register(`addresses.${index}.postal_code`)} />
                    </Field>
                    <Field label="Country" required error={itemErrors?.country?.message}>
                      <Input {...form.register(`addresses.${index}.country`)} />
                    </Field>
                    <div className="flex items-center justify-between gap-2 sm:col-span-2">
                      <label className="text-sm">Default address for this type</label>
                      <Switch
                        checked={form.watch(`addresses.${index}.is_default`)}
                        onCheckedChange={(checked) => form.setValue(`addresses.${index}.is_default`, checked)}
                        aria-label={`Default address ${index + 1}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {formError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving…" : customer ? "Save changes" : "Create customer"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
