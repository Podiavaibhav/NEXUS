"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/app-shell/app-shell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { OrgContextProvider } from "@/lib/org";

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ orgSlug: string }>();
  const orgSlug = params.orgSlug;
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=/app/${orgSlug}/dashboard`);
    }
  }, [loading, user, orgSlug, router]);

  useEffect(() => {
    if (!loading && user && user.organizations.length === 0) {
      router.replace("/onboarding");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  const org = user.organizations.find((item) => item.slug === orgSlug);
  if (!org) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold">Workspace not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This workspace does not exist, or your account is not a member.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button asChild>
              <Link href="/workspaces">Choose a workspace</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/onboarding">Create workspace</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <OrgContextProvider org={org}>
      <AppShell org={org}>{children}</AppShell>
    </OrgContextProvider>
  );
}
