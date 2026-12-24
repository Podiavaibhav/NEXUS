"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Package, Plus, Search, Tags } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { MANAGEMENT_ROLES, formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Category, Paginated, Product } from "@/lib/types";

const PAGE_SIZE = 10;

export default function ProductsPage() {
  const { org, can } = useOrg();
  const queryClient = useQueryClient();
  const canManage = can(MANAGEMENT_ROLES);
  const base = `/app/${org.slug}`;

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const categories = useQuery({
    queryKey: ["categories", org.id, "all"],
    queryFn: () => api.get<Paginated<Category>>("/api/v1/categories/", org.id, { page_size: 100 }),
  });

  const products = useQuery({
    queryKey: ["products", org.id, { debouncedSearch, category, status, page }],
    queryFn: () =>
      api.get<Paginated<Product>>("/api/v1/products/", org.id, {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        category: category === "all" ? undefined : category,
        is_active: status === "all" ? undefined : status === "active",
        ordering: "name",
      }),
  });

  const toggle = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "archive" | "unarchive" }) =>
      api.post(`/api/v1/products/${id}/${action}/`, {}, org.id),
    onSuccess: (_, variables) => {
      toast.success(variables.action === "archive" ? "Product archived." : "Product restored.");
      queryClient.invalidateQueries({ queryKey: ["products", org.id] });
      queryClient.invalidateQueries({ queryKey: ["product", org.id, variables.id] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const resetPage = () => setPage(1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description="Your catalogue for this workspace. Prices and stock rules live here."
        actions={
          canManage ? (
            <>
              <Button variant="outline" asChild>
                <Link href={`${base}/categories`}>
                  <Tags className="size-4" /> Categories
                </Link>
              </Button>
              <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
                <Link href={`${base}/products/new`}>
                  <Plus className="size-4" /> Add product
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resetPage();
            }}
            placeholder="Search name or SKU"
            className="pl-8"
            aria-label="Search products"
          />
        </div>
        <Select
          value={category}
          onValueChange={(value) => {
            setCategory(value);
            resetPage();
          }}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter by category">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.data?.results.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            resetPage();
          }}
        >
          <SelectTrigger className="w-full sm:w-36" aria-label="Filter by status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {products.isLoading ? (
        <LoadingState rows={6} />
      ) : products.isError ? (
        <ErrorState message={errorMessage(products.error)} onRetry={() => products.refetch()} />
      ) : (products.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={Package}
          title="No products found"
          description={
            debouncedSearch || category !== "all" || status !== "all"
              ? "Try different filters or clear the search."
              : "Add your first product to start building the catalogue."
          }
          action={
            canManage ? (
              <Button asChild size="sm">
                <Link href={`${base}/products/new`}>Add product</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Selling price</TableHead>
                <TableHead className="text-right">Reorder level</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.data?.results.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <Link href={`${base}/products/${product.id}`} className="font-medium hover:text-[var(--brand)]">
                      {product.name}
                    </Link>
                    <p className="font-mono text-xs text-muted-foreground">{product.sku}</p>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{product.category_detail.name}</TableCell>
                  <TableCell className="text-right text-sm tabular-nums">{formatMoney(product.cost_price, org.currency_code)}</TableCell>
                  <TableCell className="text-right text-sm font-medium tabular-nums">{formatMoney(product.selling_price, org.currency_code)}</TableCell>
                  <TableCell className="text-right text-sm tabular-nums">{product.reorder_level}</TableCell>
                  <TableCell>
                    <StatusBadge label={product.is_active ? "Active" : "Archived"} tone={product.is_active ? "success" : "neutral"} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`${base}/products/${product.id}`}>{canManage ? "Edit" : "View"}</Link>
                      </Button>
                      {canManage ? (
                        product.is_active ? (
                          <ConfirmDialog
                            trigger={
                              <Button variant="ghost" size="sm" className="text-amber-700">
                                <Archive className="size-3.5" /> Archive
                              </Button>
                            }
                            title={`Archive ${product.name}?`}
                            description="Archived products stay in reports and history but cannot be added to new orders."
                            confirmLabel="Archive product"
                            onConfirm={() => toggle.mutateAsync({ id: product.id, action: "archive" })}
                          />
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggle.mutate({ id: product.id, action: "unarchive" })}
                            disabled={toggle.isPending}
                          >
                            <ArchiveRestore className="size-3.5" /> Restore
                          </Button>
                        )
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            count={products.data?.count ?? 0}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
