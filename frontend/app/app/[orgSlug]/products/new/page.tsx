"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Tags } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { ProductForm } from "@/components/products/product-form";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Category, Paginated } from "@/lib/types";

export default function NewProductPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);

  const categories = useQuery({
    queryKey: ["categories", org.id, "all"],
    queryFn: () => api.get<Paginated<Category>>("/api/v1/categories/", org.id, { page_size: 100 }),
    enabled: canManage,
  });

  if (!canManage) {
    return (
      <EmptyState
        title="Your role cannot add products"
        description="Ask an owner, admin or manager to add or edit products."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/products`}>Back to products</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Add product"
        description="Create a catalogue item with prices and a reorder level."
        actions={
          <Button variant="outline" asChild>
            <Link href={`${base}/products`}>Back to products</Link>
          </Button>
        }
      />
      {categories.isLoading ? (
        <LoadingState rows={5} />
      ) : categories.isError ? (
        <ErrorState message={errorMessage(categories.error)} onRetry={() => categories.refetch()} />
      ) : (categories.data?.results.length ?? 0) === 0 ? (
        <EmptyState
          icon={Tags}
          title="Create a category first"
          description="Every product belongs to a category. Add one, then return here."
          action={
            <Button asChild size="sm">
              <Link href={`${base}/categories`}>Manage categories</Link>
            </Button>
          }
        />
      ) : (
        <ProductForm orgId={org.id} categories={categories.data?.results ?? []} />
      )}
    </div>
  );
}
