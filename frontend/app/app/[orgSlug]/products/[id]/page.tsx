"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES, formatDateTime, formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { InventoryBalance, Paginated, Product } from "@/lib/types";

export default function ProductDetailPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const canManage = can(MANAGEMENT_ROLES);
  const base = `/app/${org.slug}`;

  const product = useQuery({
    queryKey: ["product", org.id, params.id],
    queryFn: () => api.get<Product>(`/api/v1/products/${params.id}/`, org.id),
  });

  const inventory = useQuery({
    queryKey: ["inventory", org.id, "product", params.id],
    queryFn: () =>
      api.get<Paginated<InventoryBalance>>("/api/v1/inventory/", org.id, {
        product: params.id,
        page_size: 100,
      }),
  });

  const toggle = useMutation({
    mutationFn: (action: "archive" | "unarchive") =>
      api.post(`/api/v1/products/${params.id}/${action}/`, {}, org.id),
    onSuccess: () => {
      toast.success(product.data?.is_active ? "Product archived." : "Product restored.");
      queryClient.invalidateQueries({ queryKey: ["product", org.id, params.id] });
      queryClient.invalidateQueries({ queryKey: ["products", org.id] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`/api/v1/products/${params.id}/`, org.id),
    onSuccess: () => {
      toast.success("Product deleted.");
      queryClient.invalidateQueries({ queryKey: ["products", org.id] });
      router.push(`${base}/products`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (product.isLoading) return <LoadingState rows={6} />;
  if (product.isError || !product.data) {
    return <ErrorState message={errorMessage(product.error)} onRetry={() => product.refetch()} />;
  }
  const item = product.data;
  const totalOnHand = (inventory.data?.results ?? []).reduce((sum, row) => sum + row.on_hand_quantity, 0);
  const totalReserved = (inventory.data?.results ?? []).reduce((sum, row) => sum + row.reserved_quantity, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={item.name}
        description={`SKU ${item.sku} · ${item.category_detail.name}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/products`}>Back to products</Link>
            </Button>
            {canManage ? (
              <>
                <Button variant="outline" asChild>
                  <Link href={`${base}/products/${item.id}/edit`}>
                    <Pencil className="size-4" /> Edit
                  </Link>
                </Button>
                <Button variant="outline" onClick={() => toggle.mutate(item.is_active ? "archive" : "unarchive")} disabled={toggle.isPending}>
                  {item.is_active ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}
                  {item.is_active ? "Archive" : "Restore"}
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button variant="outline" className="text-red-600">
                      <Trash2 className="size-4" /> Delete
                    </Button>
                  }
                  title="Delete this product?"
                  description="This works only when no order, receipt or stock record references the product. Archiving is safer for products with history."
                  confirmLabel="Delete product"
                  destructive
                  onConfirm={() => remove.mutateAsync()}
                />
              </>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Product details</CardTitle>
            <StatusBadge label={item.is_active ? "Active" : "Archived"} tone={item.is_active ? "success" : "neutral"} />
          </CardHeader>
          <CardContent className="space-y-4">
            {item.image ? (
              <div className="overflow-hidden rounded-lg border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={item.name} className="max-h-64 w-full object-cover" />
              </div>
            ) : null}
            <p className="text-sm text-muted-foreground">{item.description || "No description added."}</p>
            <dl className="grid gap-4 border-t pt-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Cost price</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{formatMoney(item.cost_price, org.currency_code)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Selling price</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{formatMoney(item.selling_price, org.currency_code)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Reorder level</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{item.reorder_level}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              Created {formatDateTime(item.created_at)} · Updated {formatDateTime(item.updated_at)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stock summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">On hand</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{totalOnHand}</p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Reserved</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{totalReserved}</p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Available</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">{totalOnHand - totalReserved}</p>
              </div>
            </div>
            <Button variant="outline" className="w-full" asChild>
              <Link href={`${base}/inventory?product=${item.id}`}>Open inventory</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Stock by warehouse</h2>
        {inventory.isLoading ? (
          <LoadingState rows={3} />
        ) : inventory.isError ? (
          <ErrorState message={errorMessage(inventory.error)} onRetry={() => inventory.refetch()} />
        ) : (inventory.data?.results.length ?? 0) === 0 ? (
          <EmptyState title="No stock recorded" description="Record opening stock from the Inventory page." />
        ) : (
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Warehouse</TableHead>
                <TableHead className="text-right">On hand</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inventory.data?.results.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    {row.warehouse.name}
                    <span className="ml-2 font-mono text-xs text-muted-foreground">{row.warehouse.code}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{row.on_hand_quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.reserved_quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.available_quantity}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDateTime(row.updated_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
        )}
      </div>
    </div>
  );
}
