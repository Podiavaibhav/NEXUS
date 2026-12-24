"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { MANAGEMENT_ROLES, formatDate } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Customer, Paginated } from "@/lib/types";

const PAGE_SIZE = 10;

export default function CustomersPage() {
  const { org, can } = useOrg();
  const canManage = can(MANAGEMENT_ROLES);
  const base = `/app/${org.slug}`;
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const customers = useQuery({
    queryKey: ["customers", org.id, { debouncedSearch, page }],
    queryFn: () =>
      api.get<Paginated<Customer>>("/api/v1/customers/", org.id, {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering: "name",
      }),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="People and businesses that place orders with this workspace."
        actions={
          canManage ? (
            <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
              <Link href={`${base}/customers/new`}>
                <Plus className="size-4" /> Add customer
              </Link>
            </Button>
          ) : undefined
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
          placeholder="Search name, email or phone"
          className="pl-8"
          aria-label="Search customers"
        />
      </div>

      {customers.isLoading ? (
        <LoadingState rows={6} />
      ) : customers.isError ? (
        <ErrorState message={errorMessage(customers.error)} onRetry={() => customers.refetch()} />
      ) : (customers.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description={debouncedSearch ? "Try a different search." : "Add a customer before creating an order."}
          action={
            canManage ? (
              <Button asChild size="sm">
                <Link href={`${base}/customers/new`}>Add customer</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.data?.results.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell>
                    <Link href={`${base}/customers/${customer.id}`} className="font-medium hover:text-[var(--brand)]">
                      {customer.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{customer.email || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{customer.phone || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{customer.orders_count}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{formatDate(customer.created_at)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`${base}/customers/${customer.id}`}>View</Link>
                      </Button>
                      {canManage ? (
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`${base}/customers/${customer.id}/edit`}>Edit</Link>
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} count={customers.data?.count ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
