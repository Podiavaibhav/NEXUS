"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BUSINESS_TYPE_LABELS } from "@/lib/format";
import type { Organization } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a workspace name."),
  business_type: z.enum(["retail", "wholesale", "distribution", "ecommerce", "other"]),
});

type FormValues = z.infer<typeof schema>;

export default function OnboardingPage() {
  const { user, loading, refreshMe } = useAuth();
  const router = useRouter();
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>({});
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", business_type: "retail" },
  });

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/onboarding");
  }, [loading, user, router]);

  const onSubmit = form.handleSubmit(async (values) => {
    setServerErrors({});
    try {
      const org = await api.post<Organization>("/api/v1/organizations/", values);
      await refreshMe();
      toast.success(`${org.name} is ready.`);
      router.replace(`/app/${org.slug}/dashboard`);
    } catch (error) {
      setServerErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    }
  });

  if (loading || !user) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  return (
    <AuthLayout
      title="Create your workspace"
      description="A workspace is your organization. You become its owner and can invite your team later."
      footer={
        user.organizations.length > 0 ? (
          <button className="font-medium text-[var(--brand)] hover:underline" onClick={() => router.push("/workspaces")}>
            Back to my workspaces
          </button>
        ) : undefined
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Workspace name" htmlFor="name" error={form.formState.errors.name?.message ?? serverErrors.name?.[0]}>
          <Input id="name" placeholder="Acme Retail" {...form.register("name")} />
        </Field>
        <Field label="Business type" htmlFor="business_type" error={form.formState.errors.business_type?.message ?? serverErrors.business_type?.[0]}>
          <Select
            value={form.watch("business_type")}
            onValueChange={(value) =>
              form.setValue("business_type", value as FormValues["business_type"], { shouldValidate: true })
            }
          >
            <SelectTrigger id="business_type" className="w-full">
              <SelectValue placeholder="Select a business type" />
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
        <Field label="Your role" hint="You can invite admins, managers and staff from Team members.">
          <Input value="Owner" disabled readOnly />
        </Field>
        <Button type="submit" className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Creating workspace…" : "Create workspace"}
        </Button>
      </form>
    </AuthLayout>
  );
}
