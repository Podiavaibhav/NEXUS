"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Loader2, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { BUSINESS_TYPE_LABELS, ROLE_LABELS } from "@/lib/format";

export default function WorkspacesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/workspaces");
    if (!loading && user && user.organizations.length === 0) router.replace("/onboarding");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-muted/30 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Signed in as {user.email}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Choose a workspace</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Each workspace has separate products, inventory, orders and team members.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/onboarding">
              <Plus className="size-4" /> New workspace
            </Link>
          </Button>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {user.organizations.map((org) => (
            <Link
              key={org.id}
              href={`/app/${org.slug}/dashboard`}
              className="group rounded-2xl border bg-card p-5 shadow-sm transition-colors hover:border-[var(--brand)]/40 hover:bg-background"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Building2 className="size-5" />
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand)]" />
              </div>
              <p className="mt-4 text-base font-semibold">{org.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {BUSINESS_TYPE_LABELS[org.business_type] ?? org.business_type} · {org.currency_code}
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" /> {ROLE_LABELS[org.role] ?? org.role}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
