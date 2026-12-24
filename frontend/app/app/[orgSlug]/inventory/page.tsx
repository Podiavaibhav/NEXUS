"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Boxes, History, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { MANAGEMENT_ROLES, MOVEMENT_LABELS, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type {
  InventoryBalance,
  InventoryMovement,
  MovementType,
  Paginated,
  Product,
  Warehouse,
} from "@/lib/types";

const PAGE_SIZE = 10;

function InventoryContent() {
  const { org, can } = useOrg();
  const canManage = can(MANAGEMENT_ROLES);
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [tab, setTab] = useState(initialTab === "low" || initialTab === "movements" ? initialTab : "balances");

  const [warehouse, setWarehouse] = useState("all");
  const [search, setSearch] = useState("");
  const [movementType, setMovementType] = useState("all");
  const [balancesPage, setBalancesPage] = useState(1);
  const [lowPage, setLowPage] = useState(1);
  const [movementsPage, setMovementsPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);
  const productFilter = searchParams.get("product") ?? undefined;

  const warehouses = useQuery({
    queryKey: ["warehouses", org.id, "all"],
    queryFn: () => api.get<Paginated<Warehouse>>("/api/v1/warehouses/", org.id, { page_size: 100, ordering: "name" }),
  });
  const products = useQuery({
    queryKey: ["products", org.id, "all-active"],
    queryFn: () =>
      api.get<Paginated<Product>>("/api/v1/products/", org.id, { page_size: 100, ordering: "name", is_active: true }),
    enabled: canManage,
  });

  const baseParams = {
    warehouse: warehouse === "all" ? undefined : warehouse,
    product: productFilter,
    search: debouncedSearch || undefined,
  };

  const balances = useQuery({
    queryKey: ["inventory", org.id, "balances", { baseParams, balancesPage }],
    queryFn: () =>
      api.get<Paginated<InventoryBalance>>("/api/v1/inventory/", org.id, {
        ...baseParams,
        page: balancesPage,
        page_size: PAGE_SIZE,
      }),
    enabled: tab === "balances",
  });
  const lowStock = useQuery({
    queryKey: ["inventory", org.id, "low", { baseParams, lowPage }],
    queryFn: () =>
      api.get<Paginated<InventoryBalance>>("/api/v1/inventory/", org.id, {
        ...baseParams,
        low_stock: true,
        page: lowPage,
        page_size: PAGE_SIZE,
      }),
    enabled: tab === "low",
  });
  const movements = useQuery({
    queryKey: ["movements", org.id, { baseParams, movementType, movementsPage }],
    queryFn: () =>
      api.get<Paginated<InventoryMovement>>("/api/v1/inventory/movements/", org.id, {
        ...baseParams,
        movement_type: movementType === "all" ? undefined : movementType,
        page: movementsPage,
        page_size: PAGE_SIZE,
      }),
    enabled: tab === "movements",
  });

  const resetPages = () => {
    setBalancesPage(1);
    setLowPage(1);
    setMovementsPage(1);
  };

  const balanceTable = (rows: InventoryBalance[] | undefined, low = false) => (
    <DataTable>
      <TableHeader>
        <TableRow>
          <TableHead>Product</TableHead>
          <TableHead>Warehouse</TableHead>
          <TableHead className="text-right">On hand</TableHead>
          <TableHead className="text-right">Reserved</TableHead>
          <TableHead className="text-right">Available</TableHead>
          <TableHead className="text-right">Reorder level</TableHead>
          <TableHead>Updated</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows?.map((row) => {
          const lowRow = row.available_quantity <= row.product.reorder_level;
          return (
            <TableRow key={row.id}>
              <TableCell>
                <Link href={`/app/${org.slug}/products/${row.product.id}`} className="font-medium hover:text-[var(--brand)]">
                  {row.product.name}
                </Link>
                <p className="font-mono text-xs text-muted-foreground">{row.product.sku}</p>
              </TableCell>
              <TableCell className="text-sm">
                {row.warehouse.name}
                <span className="ml-1.5 font-mono text-xs text-muted-foreground">{row.warehouse.code}</span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{row.on_hand_quantity}</TableCell>
              <TableCell className="text-right tabular-nums">{row.reserved_quantity}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                <span className="inline-flex items-center gap-2">
                  {row.available_quantity}
                  {low || lowRow ? (
                    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Low</Badge>
                  ) : null}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{row.product.reorder_level}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{formatDateTime(row.updated_at)}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </DataTable>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description="Stock balances, the full movement ledger and low-stock alerts for this workspace."
        actions={
          canManage && products.data && warehouses.data ? (
            <AdjustStockDialog
              orgId={org.id}
              warehouses={warehouses.data.results.filter((item) => item.is_active)}
              products={products.data.results}
            />
          ) : undefined
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPages();
            }}
            placeholder="Search product or warehouse"
            className="pl-8"
            aria-label="Search inventory"
          />
        </div>
        <Select
          value={warehouse}
          onValueChange={(value) => {
            setWarehouse(value);
            resetPages();
          }}
        >
          <SelectTrigger className="w-full sm:w-52" aria-label="Filter by warehouse">
            <SelectValue placeholder="Warehouse" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All warehouses</SelectItem>
            {warehouses.data?.results.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name} ({item.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="balances">Balances</TabsTrigger>
          <TabsTrigger value="low">Low stock</TabsTrigger>
          <TabsTrigger value="movements">Movements</TabsTrigger>
        </TabsList>

        <TabsContent value="balances" className="mt-4 space-y-3">
          {balances.isLoading ? (
            <LoadingState rows={6} />
          ) : balances.isError ? (
            <ErrorState message={errorMessage(balances.error)} onRetry={() => balances.refetch()} />
          ) : (balances.data?.results.length ?? 0) === 0 ? (
            <EmptyState
              icon={Boxes}
              title="No stock balances found"
              description={
                canManage
                  ? "Record opening stock with Adjust stock, or receive a purchase order."
                  : "No stock has been recorded for these filters."
              }
            />
          ) : (
            <>
              {balanceTable(balances.data?.results)}
              <Pagination page={balancesPage} pageSize={PAGE_SIZE} count={balances.data?.count ?? 0} onPageChange={setBalancesPage} />
            </>
          )}
        </TabsContent>

        <TabsContent value="low" className="mt-4 space-y-3">
          {lowStock.isLoading ? (
            <LoadingState rows={6} />
          ) : lowStock.isError ? (
            <ErrorState message={errorMessage(lowStock.error)} onRetry={() => lowStock.refetch()} />
          ) : (lowStock.data?.results.length ?? 0) === 0 ? (
            <EmptyState icon={Boxes} title="No low-stock items" description="Available stock is above the reorder level for all matching products." />
          ) : (
            <>
              {balanceTable(lowStock.data?.results, true)}
              <Pagination page={lowPage} pageSize={PAGE_SIZE} count={lowStock.data?.count ?? 0} onPageChange={setLowPage} />
            </>
          )}
        </TabsContent>

        <TabsContent value="movements" className="mt-4 space-y-3">
          <div className="flex items-center gap-2">
            <Select
              value={movementType}
              onValueChange={(value) => {
                setMovementType(value);
                setMovementsPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-56" aria-label="Filter by movement type">
                <SelectValue placeholder="Movement type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All movement types</SelectItem>
                {Object.entries(MOVEMENT_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {movements.isLoading ? (
            <LoadingState rows={6} />
          ) : movements.isError ? (
            <ErrorState message={errorMessage(movements.error)} onRetry={() => movements.refetch()} />
          ) : (movements.data?.results.length ?? 0) === 0 ? (
            <EmptyState icon={History} title="No stock movements" description="Adjustments, reservations, sales, receipts and releases appear here." />
          ) : (
            <>
              <DataTable>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Warehouse</TableHead>
                    <TableHead className="text-right">On hand Δ</TableHead>
                    <TableHead className="text-right">Reserved Δ</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.data?.results.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(movement.created_at)}</TableCell>
                      <TableCell className="text-sm font-medium">
                        {MOVEMENT_LABELS[movement.movement_type as MovementType] ?? movement.movement_type}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">{movement.product.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{movement.product.sku}</p>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{movement.warehouse.code}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className={movement.on_hand_delta > 0 ? "text-emerald-700" : movement.on_hand_delta < 0 ? "text-red-700" : "text-muted-foreground"}>
                          {movement.on_hand_delta > 0 ? "+" : ""}
                          {movement.on_hand_delta}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className={movement.reserved_delta > 0 ? "text-amber-700" : movement.reserved_delta < 0 ? "text-sky-700" : "text-muted-foreground"}>
                          {movement.reserved_delta > 0 ? "+" : ""}
                          {movement.reserved_delta}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-56 truncate text-sm text-muted-foreground" title={movement.reason}>
                        {movement.reason || "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{movement.performed_by_name ?? "System"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
              <Pagination page={movementsPage} pageSize={PAGE_SIZE} count={movements.data?.count ?? 0} onPageChange={setMovementsPage} />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<LoadingState rows={6} />}>
      <InventoryContent />
    </Suspense>
  );
}
