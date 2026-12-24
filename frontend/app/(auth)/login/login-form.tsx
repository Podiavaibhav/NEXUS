"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type FormValues = z.infer<typeof schema>;

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>({});
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerErrors({});
    try {
      const me = await login(values.email, values.password);
      toast.success(`Welcome back, ${me.display_name}.`);
      if (nextPath && nextPath.startsWith("/")) {
        router.replace(nextPath);
      } else if (me.organizations.length > 0) {
        router.replace(`/app/${me.organizations[0].slug}/dashboard`);
      } else {
        router.replace("/onboarding");
      }
    } catch (error) {
      setServerErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    }
  });

  return (
    <AuthLayout
      title="Sign in to NEXUS"
      description="Use your work email to open your commerce workspace."
      footer={
        <>
          New to NEXUS?{" "}
          <Link href="/register" className="font-medium text-[var(--brand)] hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={form.formState.errors.email?.message ?? serverErrors.email?.[0]}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" {...form.register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={form.formState.errors.password?.message ?? serverErrors.password?.[0]}>
          <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
        </Field>
        <Button type="submit" className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-5 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Demo data: <span className="font-medium">owner@nexus.demo</span> /{" "}
        <span className="font-medium">NexusDemo123!</span> (after running <code>seed_demo</code>).
      </p>
    </AuthLayout>
  );
}
