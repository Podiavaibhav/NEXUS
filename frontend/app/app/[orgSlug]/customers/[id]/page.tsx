"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Pencil, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES, ORDER_STATUS_LABELS, formatDate, formatDateTime, formatMoney, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Customer, OrderListItem, Paginated } from "@/lib/types";

const PAGE_SIZE = 10;

export default function CustomerDetailPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);
  const [page, setPage] = useState(1);

  const customer = useQuery({
    queryKey: ["customer", org.id, params.id],
    queryFn: () => api.get<Customer>(`/api/v1/customers/${params.id}/`, org.id),
  });
  const orders = useQuery({
    queryKey: ["customer-orders", org.id, params.id, page],
    queryFn: () =>
      api.get<Paginated<OrderListItem>>(`/api/v1/customers/${params.id}/orders/`, org.id, {
        page,
        page_size: PAGE_SIZE,
      }),
  });

  if (customer.isLoading) return <LoadingState rows={5} />;
  if (customer.isError || !customer.data) {
    return <ErrorState message={errorMessage(customer.error)} onRetry={() => customer.refetch()} />;
  }
  const item = customer.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={item.name}
        description={item.email || "No email on file"}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/customers`}>Back to customers</Link>
            </Button>
            {canManage ? (
              <Button variant="outline" asChild>
                <Link href={`${base}/customers/${item.id}/edit`}>
                  <Pencil className="size-4" /> Edit
                </Link>
              </Button>
            ) : null}
            <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
              <Link href={`${base}/orders/new?customer=${item.id}`}>
                <ShoppingCart className="size-4" /> New order
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">Email: </span>{item.email || "—"}</p>
            <p><span className="text-muted-foreground">Phone: </span>{item.phone || "—"}</p>
            <p className="text-muted-foreground">Added {formatDateTime(item.created_at)}</p>
            {item.notes ? <p className="border-t pt-2 text-muted-foreground">{item.notes}</p> : null}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Addresses</CardTitle>
          </CardHeader>
          <CardContent>
            {item.addresses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No addresses on file.{canManage ? " Add one from the edit page." : ""}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {item.addresses.map((address) => (
                  <div key={address.id ?? address.line1} className="rounded-lg border p-3 text-sm">
                    <div className="mb-1 flex items-center gap-1.5">
                      <Badge variant="outline">{address.address_type === "SHIPPING" ? "Shipping" : "Billing"}</Badge>
                      {address.is_default ? <Badge variant="secondary">Default</Badge> : null}
                    </div>
                    <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p>
                    <p className="text-muted-foreground">
                      {[address.city, address.state, address.postal_code].filter(Boolean).join(", ")}
                    </p>
                    <p className="text-muted-foreground">{address.country}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Order history</h2>
        {orders.isLoading ? (
          <LoadingState rows={3} />
        ) : orders.isError ? (
          <ErrorState message={errorMessage(orders.error)} onRetry={() => orders.refetch()} />
        ) : (orders.data?.results.length ?? 0) === 0 ? (
          <EmptyState icon={ShoppingCart} title="No orders yet" description="Orders placed by this customer will appear here." />
        ) : (
          <>
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.data?.results.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <Link href={`${base}/orders/${order.id}`} className="font-medium hover:text-[var(--brand)]">
                        {order.order_number}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge label={ORDER_STATUS_LABELS[order.status] ?? order.status} tone={statusTone(order.status)} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{order.item_count}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatMoney(order.grand_total, order.currency_code)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(order.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </DataTable>
            <Pagination page={page} pageSize={PAGE_SIZE} count={orders.data?.count ?? 0} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
