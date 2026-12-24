"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

const schema = z
  .object({
    display_name: z.string().trim().min(2, "Enter your full name."),
    email: z.email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters."),
    confirm_password: z.string(),
  })
  .refine((values) => values.password === values.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });

type FormValues = z.infer<typeof schema>;

export function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>({});
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { display_name: "", email: "", password: "", confirm_password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerErrors({});
    try {
      await register(values.display_name, values.email, values.password);
      toast.success("Account created. Now create your workspace.");
      router.replace("/onboarding");
    } catch (error) {
      setServerErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      description="Start with your details. You will create a workspace in the next step."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-[var(--brand)] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Full name" htmlFor="display_name" error={form.formState.errors.display_name?.message ?? serverErrors.display_name?.[0]}>
          <Input id="display_name" autoComplete="name" placeholder="Aarav Sharma" {...form.register("display_name")} />
        </Field>
        <Field label="Work email" htmlFor="email" error={form.formState.errors.email?.message ?? serverErrors.email?.[0]}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" {...form.register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={form.formState.errors.password?.message ?? serverErrors.password?.[0]} hint="At least 8 characters.">
          <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm_password" error={form.formState.errors.confirm_password?.message}>
          <Input id="confirm_password" type="password" autoComplete="new-password" {...form.register("confirm_password")} />
        </Field>
        <Button type="submit" className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
