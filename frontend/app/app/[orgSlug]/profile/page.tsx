"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ROLE_LABELS, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Me } from "@/lib/types";

const schema = z.object({
  display_name: z.string().trim().min(2, "Enter your name.").max(120, "Use 120 characters or fewer."),
});
type FormValues = z.infer<typeof schema>;

export default function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const { org } = useOrg();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: { display_name: user?.display_name ?? "" },
  });

  const save = useMutation({
    mutationFn: (values: FormValues) => api.patch<Me>("/api/v1/auth/me/", values),
    onSuccess: async () => {
      await refreshMe();
      toast.success("Profile updated.");
    },
    onError: (error) => {
      const errors = fieldErrors(error);
      if (errors.display_name?.[0]) form.setError("display_name", { message: errors.display_name[0] });
      toast.error(errorMessage(error));
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Profile" description="Your account details across all workspaces." />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Account</CardTitle>
            <CardDescription>Your name appears on orders you create and in the audit log.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit((values) => save.mutate(values))} className="space-y-4" noValidate>
              <Field label="Display name" htmlFor="profile-name" required error={form.formState.errors.display_name?.message}>
                <Input id="profile-name" autoComplete="name" {...form.register("display_name")} />
              </Field>
              <Field label="Email address" htmlFor="profile-email" hint="Email is used to sign in and cannot be changed here.">
                <Input id="profile-email" value={user?.email ?? ""} readOnly disabled />
              </Field>
              <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Role in {org.name}</p>
              <p>{ROLE_LABELS[org.role] ?? org.role}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Member since</p>
              <p>{user ? formatDateTime(user.date_joined) : "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Workspaces</p>
              <ul className="mt-1 space-y-1">
                {user?.organizations.map((membership) => (
                  <li key={membership.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{membership.name}</span>
                    <span className="text-xs capitalize text-muted-foreground">{ROLE_LABELS[membership.role] ?? membership.role}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="border-t pt-3 text-xs text-muted-foreground">
              To sign out on this device, use Sign out in the user menu.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
