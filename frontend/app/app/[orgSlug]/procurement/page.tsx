"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Plus, Search } from "lucide-react";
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
import { MANAGEMENT_ROLES, PO_STATUS_LABELS, formatDate, formatMoney, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Paginated, PurchaseOrderListItem } from "@/lib/types";

const PAGE_SIZE = 10;

export default function ProcurementPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const orders = useQuery({
    queryKey: ["purchase-orders", org.id, { debouncedSearch, status, page }],
    queryFn: () =>
      api.get<Paginated<PurchaseOrderListItem>>("/api/v1/purchase-orders/", org.id, {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
      }),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Procurement is not available for your role"
        description="Owners, admins and managers can raise and receive purchase orders."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/dashboard`}>Back to overview</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Procurement"
        description="Purchase orders and goods receipts. Receiving goods adds stock and writes to the movement ledger."
        actions={
          <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
            <Link href={`${base}/procurement/new`}>
              <Plus className="size-4" /> New purchase order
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
            placeholder="Search PO number or supplier"
            className="pl-8"
            aria-label="Search purchase orders"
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
            {Object.entries(PO_STATUS_LABELS).map(([value, label]) => (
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
          icon={ClipboardList}
          title="No purchase orders found"
          description={debouncedSearch || status !== "all" ? "Try different filters." : "Create a purchase order to restock from a supplier."}
          action={
            <Button asChild size="sm">
              <Link href={`${base}/procurement/new`}>New purchase order</Link>
            </Button>
          }
        />
      ) : (
        <>
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Purchase order</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expected</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead className="text-right">Subtotal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.data?.results.map((po) => (
                <TableRow key={po.id}>
                  <TableCell>
                    <Link href={`${base}/procurement/${po.id}`} className="font-mono text-sm font-medium hover:text-[var(--brand)]">
                      {po.purchase_order_number}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm font-medium">{po.supplier.name}</TableCell>
                  <TableCell className="font-mono text-xs">{po.warehouse.code}</TableCell>
                  <TableCell>
                    <StatusBadge label={PO_STATUS_LABELS[po.status] ?? po.status} tone={statusTone(po.status)} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{po.expected_delivery_date ? formatDate(po.expected_delivery_date) : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{po.item_count}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatMoney(po.subtotal, org.currency_code)}</TableCell>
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
