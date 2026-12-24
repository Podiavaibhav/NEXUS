"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, LoadingState } from "@/components/shared/states";
import { PurchaseOrderForm } from "@/components/procurement/purchase-order-form";
import { Button } from "@/components/ui/button";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";

function NewPurchaseOrderContent() {
  const { org } = useOrg();
  const searchParams = useSearchParams();
  return <PurchaseOrderForm orgId={org.id} presetSupplier={searchParams.get("supplier") ?? undefined} />;
}

export default function NewPurchaseOrderPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;

  if (!can(MANAGEMENT_ROLES)) {
    return (
      <EmptyState
        title="Procurement is not available for your role"
        description="Owners, admins and managers can create purchase orders."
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
        title="New purchase order"
        description="Start with a draft. Submit it to the supplier, then receive goods fully or in parts."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/procurement`}>Back to procurement</Link>
          </Button>
        }
      />
      <Suspense fallback={<LoadingState rows={6} />}>
        <NewPurchaseOrderContent />
      </Suspense>
    </div>
  );
}
