"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Supplier } from "@/lib/types";

export default function SupplierDetailPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);

  const supplier = useQuery({
    queryKey: ["supplier", org.id, params.id],
    queryFn: () => api.get<Supplier>(`/api/v1/suppliers/${params.id}/`, org.id),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Suppliers are not available for your role"
        description="Owners, admins and managers can view suppliers."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/dashboard`}>Back to overview</Link>
          </Button>
        }
      />
    );
  }
  if (supplier.isLoading) return <LoadingState rows={4} />;
  if (supplier.isError || !supplier.data) {
    return <ErrorState message={errorMessage(supplier.error)} onRetry={() => supplier.refetch()} />;
  }
  const item = supplier.data;

  return (
    <div className="space-y-5">
      <PageHeader
        title={item.name}
        description={item.contact_name ? `Contact: ${item.contact_name}` : "Supplier record"}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/suppliers`}>Back to suppliers</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`${base}/suppliers/${item.id}/edit`}>
                <Pencil className="size-4" /> Edit
              </Link>
            </Button>
            <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
              <Link href={`${base}/procurement/new?supplier=${item.id}`}>New purchase order</Link>
            </Button>
          </>
        }
      />
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">Supplier details</CardTitle>
          <StatusBadge label={item.is_active ? "Active" : "Inactive"} tone={item.is_active ? "success" : "neutral"} />
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="space-y-2">
            <p><span className="text-muted-foreground">Email: </span>{item.email || "—"}</p>
            <p><span className="text-muted-foreground">Phone: </span>{item.phone || "—"}</p>
            <p className="text-muted-foreground">Added {formatDateTime(item.created_at)}</p>
          </div>
          <div className="space-y-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Address</p>
              <p className="mt-1 whitespace-pre-line">{item.address || "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Notes</p>
              <p className="mt-1 whitespace-pre-line">{item.notes || "—"}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
