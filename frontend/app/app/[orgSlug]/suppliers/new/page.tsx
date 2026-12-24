"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { SupplierForm } from "@/components/suppliers/supplier-form";
import { Button } from "@/components/ui/button";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";

export default function NewSupplierPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;

  if (!can(MANAGEMENT_ROLES)) {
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="Add supplier"
        description="Keep vendor contact details ready for purchase orders."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/suppliers`}>Back to suppliers</Link>
          </Button>
        }
      />
      <SupplierForm orgId={org.id} />
    </div>
  );
}
