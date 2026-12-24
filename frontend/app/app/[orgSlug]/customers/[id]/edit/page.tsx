"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { CustomerForm } from "@/components/customers/customer-form";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Customer } from "@/lib/types";

export default function EditCustomerPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);

  const customer = useQuery({
    queryKey: ["customer", org.id, params.id],
    queryFn: () => api.get<Customer>(`/api/v1/customers/${params.id}/`, org.id),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Your role cannot edit customers"
        description="Ask an owner, admin or manager to change customer details."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/customers/${params.id}`}>Back to customer</Link>
          </Button>
        }
      />
    );
  }

  if (customer.isLoading) return <LoadingState rows={5} />;
  if (customer.isError || !customer.data) {
    return <ErrorState message={errorMessage(customer.error)} onRetry={() => customer.refetch()} />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Edit ${customer.data.name}`}
        description="Existing orders keep the customer name they were created with."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/customers/${customer.data.id}`}>Back to customer</Link>
          </Button>
        }
      />
      <CustomerForm orgId={org.id} customer={customer.data} />
    </div>
  );
}
