"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { InventoryBalance, Paginated, Warehouse } from "@/lib/types";

export default function WarehouseDetailPage() {
  const { org } = useOrg();
  const params = useParams<{ id: string }>();
  const base = `/app/${org.slug}`;

  const warehouse = useQuery({
    queryKey: ["warehouse", org.id, params.id],
    queryFn: () => api.get<Warehouse>(`/api/v1/warehouses/${params.id}/`, org.id),
  });
  const balances = useQuery({
    queryKey: ["inventory", org.id, "warehouse", params.id],
    queryFn: () =>
      api.get<Paginated<InventoryBalance>>("/api/v1/inventory/", org.id, {
        warehouse: params.id,
        page_size: 100,
        ordering: "product__name",
      }),
  });

  if (warehouse.isLoading) return <LoadingState rows={5} />;
  if (warehouse.isError || !warehouse.data) {
    return <ErrorState message={errorMessage(warehouse.error)} onRetry={() => warehouse.refetch()} />;
  }
  const item = warehouse.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={item.name}
        description={`Warehouse code ${item.code}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/warehouses`}>Back to warehouses</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`${base}/inventory?warehouse=${item.id}`}>Open in inventory</Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Details</CardTitle>
          <StatusBadge label={item.is_active ? "Active" : "Inactive"} tone={item.is_active ? "success" : "neutral"} />
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Address</p>
            <p className="mt-1">
              {item.line1}
              {item.line2 ? `, ${item.line2}` : ""}
              <br />
              {item.city}, {item.state} {item.postal_code}
              <br />
              {item.country}
            </p>
          </div>
          <div className="space-y-1 text-muted-foreground">
            <p>Created {formatDateTime(item.created_at)}</p>
            <p>Updated {formatDateTime(item.updated_at)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Stock in this warehouse</h2>
        {balances.isLoading ? (
          <LoadingState rows={4} />
        ) : balances.isError ? (
          <ErrorState message={errorMessage(balances.error)} onRetry={() => balances.refetch()} />
        ) : (balances.data?.results.length ?? 0) === 0 ? (
          <EmptyState title="No stock in this warehouse" description="Record opening stock or receive a purchase order into this warehouse." />
        ) : (
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">On hand</TableHead>
                <TableHead className="text-right">Reserved</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {balances.data?.results.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`${base}/products/${row.product.id}`} className="font-medium hover:text-[var(--brand)]">
                      {row.product.name}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">{row.product.sku}</p>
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
