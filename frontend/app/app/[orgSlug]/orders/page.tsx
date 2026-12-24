"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, ShoppingCart } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ORDER_STATUS_LABELS, formatDateTime, formatMoney, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { OrderListItem, Paginated } from "@/lib/types";

const PAGE_SIZE = 10;

function OrdersContent() {
  const { org } = useOrg();
  const base = `/app/${org.slug}`;
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus && initialStatus in ORDER_STATUS_LABELS ? initialStatus : "all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const orders = useQuery({
    queryKey: ["orders", org.id, { debouncedSearch, status, page }],
    queryFn: () =>
      api.get<Paginated<OrderListItem>>("/api/v1/orders/", org.id, {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
      }),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Every order reserves stock at creation. Payment, fulfilment and delivery move it through the workflow."
        actions={
          <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
            <Link href={`${base}/orders/new`}>
              <Plus className="size-4" /> Create order
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search order number or customer"
            className="pl-8"
            aria-label="Search orders"
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48" aria-label="Filter by status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {orders.isLoading ? (
        <LoadingState rows={6} />
      ) : orders.isError ? (
        <ErrorState message={errorMessage(orders.error)} onRetry={() => orders.refetch()} />
      ) : (orders.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No orders found"
          description={debouncedSearch || status !== "all" ? "Try different filters." : "Create your first order to reserve stock and take payment."}
          action={
            <Button asChild size="sm">
              <Link href={`${base}/orders/new`}>Create order</Link>
            </Button>
          }
        />
      ) : (
        <>
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Warehouse</TableHead>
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
                    <Link href={`${base}/orders/${order.id}`} className="font-mono text-sm font-medium hover:text-[var(--brand)]">
                      {order.order_number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium">{order.customer.name}</p>
                    <p className="text-xs text-muted-foreground">{order.customer.email}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{order.warehouse.code}</TableCell>
                  <TableCell>
                    <StatusBadge label={ORDER_STATUS_LABELS[order.status] ?? order.status} tone={statusTone(order.status)} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{order.item_count}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatMoney(order.grand_total, order.currency_code)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(order.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} count={orders.data?.count ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<LoadingState rows={6} />}>
      <OrdersContent />
    </Suspense>
  );
}
