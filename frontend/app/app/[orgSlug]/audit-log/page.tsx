"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ScrollText, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ADMIN_ROLES, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { AuditLogItem, Paginated } from "@/lib/types";

const PAGE_SIZE = 15;

export default function AuditLogPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;
  const canView = can(ADMIN_ROLES);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const logs = useQuery({
    queryKey: ["audit-log", org.id, { debouncedSearch, page }],
    queryFn: () =>
      api.get<Paginated<AuditLogItem>>("/api/v1/audit-logs/", org.id, {
        page,
        page_size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        ordering: "-created_at",
      }),
    enabled: canView,
  });

  if (!canView) {
    return (
      <EmptyState
        title="Audit log is restricted"
        description="Only owners and admins can view the audit log."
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
        title="Audit log"
        description="A record of important actions in this workspace, including who did what and when."
      />

      <div className="relative sm:max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search action, resource or actor"
          className="pl-8"
          aria-label="Search audit log"
        />
      </div>

      {logs.isLoading ? (
        <LoadingState rows={8} />
      ) : logs.isError ? (
        <ErrorState message={errorMessage(logs.error)} onRetry={() => logs.refetch()} />
      ) : (logs.data?.results.length ?? 0) === 0 ? (
        <EmptyState icon={ScrollText} title="No audit entries found" description={debouncedSearch ? "Try a different search." : "Actions in this workspace will be recorded here."} />
      ) : (
        <>
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.data?.results.map((entry) => {
                const detail = Object.entries(entry.metadata ?? {})
                  .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
                  .join(", ");
                return (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(entry.created_at)}</TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">{entry.actor_name ?? "System"}</p>
                      {entry.actor_email ? <p className="text-xs text-muted-foreground">{entry.actor_email}</p> : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{entry.action}</TableCell>
                    <TableCell className="text-sm">
                      <span className="font-medium">{entry.resource_type}</span>
                      {entry.resource_id ? (
                        <span className="block max-w-32 truncate font-mono text-xs text-muted-foreground" title={entry.resource_id}>
                          {entry.resource_id}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-72 truncate text-xs text-muted-foreground" title={detail}>
                      {detail || "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{entry.ip_address ?? "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} count={logs.data?.count ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
