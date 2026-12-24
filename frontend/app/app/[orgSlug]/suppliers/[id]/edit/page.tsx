"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { SupplierForm } from "@/components/suppliers/supplier-form";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Supplier } from "@/lib/types";

export default function EditSupplierPage() {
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
        description="Owners, admins and managers can manage suppliers."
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

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Edit ${supplier.data.name}`}
        description="Update contact details or deactivate the supplier."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/suppliers/${supplier.data.id}`}>Back to supplier</Link>
          </Button>
        }
      />
      <SupplierForm orgId={org.id} supplier={supplier.data} />
    </div>
  );
}
