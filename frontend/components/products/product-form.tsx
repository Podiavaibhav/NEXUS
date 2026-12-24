"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ImagePlus, X } from "lucide-react";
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
import type { Category, Product } from "@/lib/types";

const pricePattern = /^\d+(\.\d{1,2})?$/;

const schema = z.object({
  name: z.string().trim().min(2, "Enter a product name."),
  sku: z.string().trim().min(1, "Enter a SKU.").max(64, "Use 64 characters or fewer."),
  category: z.string().min(1, "Select a category."),
  description: z.string().max(4000, "Description is too long.").optional(),
  cost_price: z.string().regex(pricePattern, "Use a non-negative amount with up to 2 decimals."),
  selling_price: z.string().regex(pricePattern, "Use a non-negative amount with up to 2 decimals."),
  reorder_level: z.coerce.number().int("Use a whole number.").min(0, "Cannot be negative."),
  is_active: z.boolean(),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

export function ProductForm({
  orgId,
  categories,
  product,
}: {
  orgId: string;
  categories: Category[];
  product?: Product;
}) {
  const router = useRouter();
  const { org } = useOrg();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(product?.image ?? null);
  const [imageError, setImageError] = useState<string | null>(null);
  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: product?.name ?? "",
      sku: product?.sku ?? "",
      category: product?.category ?? "",
      description: product?.description ?? "",
      cost_price: product?.cost_price ?? "0.00",
      selling_price: product?.selling_price ?? "0.00",
      reorder_level: product?.reorder_level ?? 5,
      is_active: product?.is_active ?? true,
    },
  });

  const onPickImage = (file: File | null) => {
    setImageError(null);
    if (!file) {
      setImageFile(null);
      setImagePreview(product?.image ?? null);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImageError("Image files must be 2 MB or smaller.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageError("Use a JPEG, PNG or WEBP image.");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const formData = new FormData();
    formData.append("name", values.name);
    formData.append("sku", values.sku);
    formData.append("category", values.category);
    formData.append("description", values.description ?? "");
    formData.append("cost_price", values.cost_price);
    formData.append("selling_price", values.selling_price);
    formData.append("reorder_level", String(values.reorder_level));
    formData.append("is_active", values.is_active ? "true" : "false");
    if (imageFile) formData.append("image", imageFile);
    try {
      const saved = product
        ? await api.postForm<Product>(`/api/v1/products/${product.id}/`, formData, orgId, "PATCH")
        : await api.postForm<Product>("/api/v1/products/", formData, orgId, "POST");
      toast.success(product ? "Product updated." : "Product created.");
      router.push(`/app/${org.slug}/products/${saved.id}`);
    } catch (error) {
      const errors = fieldErrors(error);
      for (const [field, messages] of Object.entries(errors)) {
        if (field in values && messages[0]) {
          form.setError(field as keyof FormValues, { message: messages[0] });
        }
      }
      toast.error(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-3" noValidate>
      <div className="space-y-4 rounded-xl border bg-card p-5 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Product name" htmlFor="name" required error={form.formState.errors.name?.message} className="sm:col-span-2">
            <Input id="name" placeholder="Aurora Wireless Headphones" {...form.register("name")} />
          </Field>
          <Field label="SKU" htmlFor="sku" required error={form.formState.errors.sku?.message} hint="Unique inside this workspace.">
            <Input id="sku" placeholder="ELC-001" {...form.register("sku")} />
          </Field>
          <Field label="Category" required error={form.formState.errors.category?.message}>
            <Select
              value={form.watch("category")}
              onValueChange={(value) => form.setValue("category", value, { shouldValidate: true })}
            >
              <SelectTrigger className="w-full" aria-label="Category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Cost price" htmlFor="cost_price" required error={form.formState.errors.cost_price?.message}>
            <Input id="cost_price" inputMode="decimal" placeholder="1850.00" {...form.register("cost_price")} />
          </Field>
          <Field label="Selling price" htmlFor="selling_price" required error={form.formState.errors.selling_price?.message}>
            <Input id="selling_price" inputMode="decimal" placeholder="2999.00" {...form.register("selling_price")} />
          </Field>
          <Field label="Reorder level" htmlFor="reorder_level" required error={form.formState.errors.reorder_level?.message} hint="Low-stock alerts trigger when available stock is at or below this level.">
            <Input id="reorder_level" type="number" min={0} step={1} {...form.register("reorder_level")} />
          </Field>
          <Field label="Description" htmlFor="description" error={form.formState.errors.description?.message} className="sm:col-span-2">
            <Textarea id="description" rows={4} placeholder="Short product description" {...form.register("description")} />
          </Field>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm font-medium">Status</p>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm">Active product</p>
              <p className="text-xs text-muted-foreground">Archived products cannot be added to new orders.</p>
            </div>
            <Switch
              checked={form.watch("is_active")}
              onCheckedChange={(checked) => form.setValue("is_active", checked)}
              aria-label="Active product"
            />
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm font-medium">Product image</p>
          <p className="mt-1 text-xs text-muted-foreground">JPEG, PNG or WEBP. Maximum 2 MB.</p>
          {imagePreview ? (
            <div className="relative mt-3 overflow-hidden rounded-lg border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="Product image preview" className="h-40 w-full object-cover" />
              <button
                type="button"
                onClick={() => onPickImage(null)}
                className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-background/90 shadow"
                aria-label="Remove image"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}
          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-3 text-sm text-muted-foreground hover:bg-muted">
            <ImagePlus className="size-4" />
            {imagePreview ? "Choose another image" : "Choose an image"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => onPickImage(event.target.files?.[0] ?? null)}
            />
          </label>
          {imageError ? <p className="mt-2 text-xs text-red-600">{imageError}</p> : null}
        </div>

        <div className="flex flex-col gap-2">
          <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving…" : product ? "Save changes" : "Create product"}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}
