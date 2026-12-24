"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { PurchaseOrderForm } from "@/components/procurement/purchase-order-form";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { PurchaseOrder } from "@/lib/types";

export default function EditPurchaseOrderPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);

  const po = useQuery({
    queryKey: ["purchase-order", org.id, params.id],
    queryFn: () => api.get<PurchaseOrder>(`/api/v1/purchase-orders/${params.id}/`, org.id),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Procurement is not available for your role"
        description="Owners, admins and managers can edit purchase orders."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/dashboard`}>Back to overview</Link>
          </Button>
        }
      />
    );
  }
  if (po.isLoading) return <LoadingState rows={5} />;
  if (po.isError || !po.data) {
    return <ErrorState message={errorMessage(po.error)} onRetry={() => po.refetch()} />;
  }
  if (po.data.status !== "DRAFT") {
    return (
      <EmptyState
        title="Only draft purchase orders can be edited"
        description="This purchase order has already been submitted or processed."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/procurement/${po.data.id}`}>Back to purchase order</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Edit ${po.data.purchase_order_number}`}
        description="Update a draft purchase order before you submit it to the supplier."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/procurement/${po.data.id}`}>Back to purchase order</Link>
          </Button>
        }
      />
      <PurchaseOrderForm orgId={org.id} purchaseOrder={po.data} />
    </div>
  );
}
