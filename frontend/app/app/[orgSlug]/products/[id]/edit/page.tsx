"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { ProductForm } from "@/components/products/product-form";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Category, Paginated, Product } from "@/lib/types";

export default function EditProductPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);

  const categories = useQuery({
    queryKey: ["categories", org.id, "all"],
    queryFn: () => api.get<Paginated<Category>>("/api/v1/categories/", org.id, { page_size: 100 }),
    enabled: canManage,
  });
  const product = useQuery({
    queryKey: ["product", org.id, params.id],
    queryFn: () => api.get<Product>(`/api/v1/products/${params.id}/`, org.id),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Your role cannot edit products"
        description="Ask an owner, admin or manager to change product details."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/products/${params.id}`}>Back to product</Link>
          </Button>
        }
      />
    );
  }

  if (categories.isLoading || product.isLoading) return <LoadingState rows={5} />;
  if (categories.isError || product.isError || !product.data) {
    return <ErrorState message={errorMessage(product.error ?? categories.error)} onRetry={() => product.refetch()} />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Edit ${product.data.name}`}
        description="Changes apply to future orders. Existing order items keep their price snapshots."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/products/${product.data.id}`}>Back to product</Link>
          </Button>
        }
      />
      <ProductForm orgId={org.id} categories={categories.data?.results ?? []} product={product.data} />
    </div>
  );
}
