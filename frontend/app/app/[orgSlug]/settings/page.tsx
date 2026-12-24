"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Building2, Info } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Field } from "@/components/shared/form-field";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ADMIN_ROLES, BUSINESS_TYPE_LABELS, ROLE_LABELS, formatDateTime } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Organization } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a workspace name.").max(160),
  business_type: z.enum(["retail", "wholesale", "distribution", "ecommerce", "other"]),
  timezone: z.string().trim().min(1, "Enter an IANA timezone, for example Asia/Kolkata."),
  currency_code: z.string().trim().regex(/^[A-Za-z]{3}$/, "Use a 3-letter currency code such as INR or USD."),
});

type FormValues = z.input<typeof schema>;
type ParsedValues = z.output<typeof schema>;

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

export default function SettingsPage() {
  const { org, can } = useOrg();
  const { refreshMe } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const base = `/app/${org.slug}`;
  const isAdmin = can(ADMIN_ROLES);
  const isOwner = org.role === "owner";
  const [saved, setSaved] = useState(false);

  const detail = useQuery({
    queryKey: ["organization", org.id],
    queryFn: () => api.get<Organization>(`/api/v1/organizations/${org.id}/`),
  });

  const form = useForm<FormValues, unknown, ParsedValues>({
    resolver: zodResolver(schema),
    values: {
      name: detail.data?.name ?? org.name,
      business_type: (detail.data?.business_type ?? org.business_type) as FormValues["business_type"],
      timezone: detail.data?.timezone ?? org.timezone,
      currency_code: detail.data?.currency_code ?? org.currency_code,
    },
  });

  const save = useMutation({
    mutationFn: (values: ParsedValues) =>
      api.patch<Organization>(`/api/v1/organizations/${org.id}/`, values),
    onSuccess: async () => {
      toast.success("Workspace settings saved.");
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ["organization", org.id] });
      await refreshMe();
    },
    onError: (error) => {
      const errors = fieldErrors(error);
      for (const [field, messages] of Object.entries(errors)) {
        if (messages[0] && ["name", "business_type", "timezone", "currency_code"].includes(field)) {
          form.setError(field as keyof FormValues, { message: messages[0] });
        }
      }
      toast.error(errorMessage(error));
    },
  });

  const deactivate = useMutation({
    mutationFn: () => api.delete(`/api/v1/organizations/${org.id}/`),
    onSuccess: async () => {
      toast.success("Workspace deactivated.");
      queryClient.clear();
      await refreshMe();
      router.replace("/workspaces");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const errors = form.formState.errors;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workspace settings"
        description="General information, locale and currency for this workspace. Reports use the workspace timezone."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">General</CardTitle>
            <CardDescription>
              {isAdmin
                ? "Changes apply to everyone in this workspace."
                : "Only owners and admins can change workspace settings."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {detail.isLoading ? (
              <LoadingState rows={4} />
            ) : detail.isError ? (
              <ErrorState message={errorMessage(detail.error)} onRetry={() => detail.refetch()} />
            ) : (
              <form onSubmit={form.handleSubmit((values) => save.mutate(values))} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Workspace name" htmlFor="org-name" required error={errors.name?.message}>
                    <Input id="org-name" disabled={!isAdmin} {...form.register("name")} />
                  </Field>
                  <Field label="Business type" required error={errors.business_type?.message}>
                    <Select
                      value={form.watch("business_type")}
                      onValueChange={(value) => form.setValue("business_type", value as FormValues["business_type"], { shouldValidate: true })}
                      disabled={!isAdmin}
                    >
                      <SelectTrigger className="w-full" aria-label="Business type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(BUSINESS_TYPE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Timezone" htmlFor="org-timezone" required error={errors.timezone?.message} hint="IANA timezone, for example Asia/Kolkata.">
                    <Input id="org-timezone" list="timezone-options" disabled={!isAdmin} {...form.register("timezone")} />
                    <datalist id="timezone-options">
                      {COMMON_TIMEZONES.map((zone) => (
                        <option key={zone} value={zone} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Currency code" htmlFor="org-currency" required error={errors.currency_code?.message} hint="3-letter ISO code. Used for all amounts in this workspace.">
                    <Input id="org-currency" maxLength={3} disabled={!isAdmin} className="uppercase" {...form.register("currency_code")} />
                  </Field>
                </div>
                {!isAdmin ? (
                  <p className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    You have read-only access to these settings. Ask an owner or admin for changes.
                  </p>
                ) : null}
                {saved ? (
                  <p className="text-sm text-emerald-700">Settings saved.</p>
                ) : null}
                {isAdmin ? (
                  <Button type="submit" className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={save.isPending}>
                    {save.isPending ? "Saving…" : "Save changes"}
                  </Button>
                ) : (
                  <Button type="button" variant="outline" asChild>
                    <a href={`${base}/dashboard`}>Back to overview</a>
                  </Button>
                )}
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4" /> Workspace info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">URL slug</p>
              <p className="font-mono">{org.slug}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Your role</p>
              <p>{ROLE_LABELS[org.role] ?? org.role}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Workspace ID</p>
              <p className="break-all font-mono text-xs">{org.id}</p>
            </div>
            {detail.data ? (
              <>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Status</p>
                  <p>{detail.data.is_active ? "Active" : "Inactive"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Created</p>
                  <p>{formatDateTime(detail.data.created_at)}</p>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {isOwner ? (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-red-700">
              <AlertTriangle className="size-4" /> Danger zone
            </CardTitle>
            <CardDescription>
              Deactivating the workspace hides it from every member and blocks access. Records are kept in the database, but members can no longer open the workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ConfirmDialog
              trigger={
                <Button variant="destructive" disabled={deactivate.isPending}>
                  Deactivate workspace
                </Button>
              }
              title={`Deactivate ${org.name}?`}
              description="Every member loses access to this workspace immediately. This cannot be undone from the app. Make sure you have exported any reports you need."
              confirmLabel="Deactivate workspace"
              destructive
              onConfirm={() => deactivate.mutateAsync()}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
