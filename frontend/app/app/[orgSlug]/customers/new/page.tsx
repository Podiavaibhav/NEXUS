"use client";

import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/states";
import { CustomerForm } from "@/components/customers/customer-form";
import { Button } from "@/components/ui/button";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";

export default function NewCustomerPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;

  if (!can(MANAGEMENT_ROLES)) {
    return (
      <EmptyState
        title="Your role cannot add customers"
        description="Ask an owner, admin or manager to add customers."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/customers`}>Back to customers</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Add customer"
        description="Customer records can hold shipping and billing addresses."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/customers`}>Back to customers</Link>
          </Button>
        }
      />
      <CustomerForm orgId={org.id} />
    </div>
  );
}
