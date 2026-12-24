"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Category, Paginated } from "@/lib/types";

interface FormState {
  name: string;
  description: string;
  is_active: boolean;
}

const emptyForm: FormState = { name: "", description: "", is_active: true };

export default function CategoriesPage() {
  const { org, can } = useOrg();
  const queryClient = useQueryClient();
  const canManage = can(MANAGEMENT_ROLES);
  const base = `/app/${org.slug}`;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const categories = useQuery({
    queryKey: ["categories", org.id, "all"],
    queryFn: () => api.get<Paginated<Category>>("/api/v1/categories/", org.id, { page_size: 100, ordering: "name" }),
  });

  const save = useMutation({
    mutationFn: () => {
      if (form.name.trim().length < 2) throw new Error("Category name must be at least 2 characters.");
      const payload = { name: form.name.trim(), description: form.description, is_active: form.is_active };
      return editing
        ? api.patch<Category>(`/api/v1/categories/${editing.id}/`, payload, org.id)
        : api.post<Category>("/api/v1/categories/", payload, org.id);
    },
    onSuccess: () => {
      toast.success(editing ? "Category updated." : "Category created.");
      queryClient.invalidateQueries({ queryKey: ["categories", org.id] });
      setOpen(false);
      setEditing(null);
      setForm(emptyForm);
      setError(null);
    },
    onError: (err) => {
      const errors = fieldErrors(err);
      setError(errors.name?.[0] ?? errorMessage(err));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/categories/${id}/`, org.id),
    onSuccess: () => {
      toast.success("Category deleted.");
      queryClient.invalidateQueries({ queryKey: ["categories", org.id] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
    setOpen(true);
  };
  const openEdit = (category: Category) => {
    setEditing(category);
    setForm({ name: category.name, description: category.description, is_active: category.is_active });
    setError(null);
    setOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Group products for browsing, filtering and reporting."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/products`}>Back to products</Link>
            </Button>
            {canManage ? (
              <Button className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" onClick={openCreate}>
                <Plus className="size-4" /> Add category
              </Button>
            ) : null}
          </>
        }
      />

      {categories.isLoading ? (
        <LoadingState rows={4} />
      ) : categories.isError ? (
        <ErrorState message={errorMessage(categories.error)} onRetry={() => categories.refetch()} />
      ) : (categories.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={Tags}
          title="No categories yet"
          description="Add a category before creating products."
          action={canManage ? <Button size="sm" onClick={openCreate}>Add category</Button> : undefined}
        />
      ) : (
        <DataTable>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.data?.results.map((category) => (
              <TableRow key={category.id}>
                <TableCell className="font-medium">{category.name}</TableCell>
                <TableCell className="max-w-md truncate text-sm text-muted-foreground">
                  {category.description || "—"}
                </TableCell>
                <TableCell>
                  <StatusBadge label={category.is_active ? "Active" : "Inactive"} tone={category.is_active ? "success" : "neutral"} />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1.5">
                    {canManage ? (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(category)}>
                          <Pencil className="size-3.5" /> Edit
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button variant="ghost" size="sm" className="text-red-600">
                              <Trash2 className="size-3.5" /> Delete
                            </Button>
                          }
                          title={`Delete ${category.name}?`}
                          description="Categories with products cannot be deleted. Move those products first."
                          confirmLabel="Delete category"
                          destructive
                          onConfirm={() => remove.mutateAsync(category.id)}
                        />
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">Read only</span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit category" : "Add category"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="Electronics"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="category-description">Description</Label>
              <Textarea
                id="category-description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                placeholder="Optional short description"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.is_active}
                onCheckedChange={(checked) => setForm((prev) => ({ ...prev, is_active: checked === true }))}
              />
              Active
            </label>
            {error ? <p className="text-xs text-red-600" role="alert">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? "Saving…" : editing ? "Save changes" : "Create category"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
