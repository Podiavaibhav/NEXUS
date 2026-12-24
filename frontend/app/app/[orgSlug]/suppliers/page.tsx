"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Truck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { MANAGEMENT_ROLES, formatDate } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Paginated, Supplier } from "@/lib/types";

const PAGE_SIZE = 10;

export default function SuppliersPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);
  const canManage = can(MANAGEMENT_ROLES);

  const suppliers = useQuery({
    queryKey: ["suppliers", org.id, { debouncedSearch, page }],
    queryFn: () =>
      api.get<Paginated<Supplier>>("/api/v1/suppliers/", org.id, {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering: "name",
      }),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Suppliers are not available for your role"
        description="Owners, admins and managers can manage suppliers and procurement."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={base + "/dashboard"}>Back to overview</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        description="Vendors you buy stock from for purchase orders."
        actions={
          <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
            <Link href={`${base}/suppliers/new`}>
              <Plus className="size-4" /> Add supplier
            </Link>
          </Button>
        }
      />

      <div className="relative sm:max-w-xs">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search supplier name"
          className="pl-8"
          aria-label="Search suppliers"
        />
      </div>

      {suppliers.isLoading ? (
        <LoadingState rows={6} />
      ) : suppliers.isError ? (
        <ErrorState message={errorMessage(suppliers.error)} onRetry={() => suppliers.refetch()} />
      ) : (suppliers.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={Truck}
          title="No suppliers found"
          description={debouncedSearch ? "Try a different search." : "Add a supplier to start raising purchase orders."}
          action={
            <Button asChild size="sm">
              <Link href={`${base}/suppliers/new`}>Add supplier</Link>
            </Button>
          }
        />
      ) : (
        <>
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suppliers.data?.results.map((supplier) => (
                <TableRow key={supplier.id}>
                  <TableCell>
                    <Link href={`${base}/suppliers/${supplier.id}`} className="font-medium hover:text-[var(--brand)]">
                      {supplier.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{supplier.contact_name || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{supplier.email || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{supplier.phone || "—"}</TableCell>
                  <TableCell>
                    <StatusBadge label={supplier.is_active ? "Active" : "Inactive"} tone={supplier.is_active ? "success" : "neutral"} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(supplier.created_at)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`${base}/suppliers/${supplier.id}`}>View</Link>
                      </Button>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`${base}/suppliers/${supplier.id}/edit`}>Edit</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} count={suppliers.data?.count ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
