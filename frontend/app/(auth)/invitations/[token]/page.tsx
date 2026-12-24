"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage, fieldErrors, setAccessToken, type AuthResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const schema = z.object({
  display_name: z.string().trim().min(2, "Enter your full name."),
  password: z.string().min(8, "Use at least 8 characters."),
});

type FormValues = z.infer<typeof schema>;

export default function AcceptInvitationPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const { user, loading, setUser } = useAuth();
  const router = useRouter();
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>({});
  const [accepting, setAccepting] = useState(false);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { display_name: "", password: "" },
  });

  const applySession = (data: AuthResponse) => {
    setAccessToken(data.access);
    setUser({
      id: data.user.id,
      email: data.user.email,
      display_name: data.user.display_name,
      date_joined: data.user.date_joined,
      organizations: data.user.organizations,
    });
    toast.success("Invitation accepted.");
    const first = data.user.organizations[0];
    router.replace(first ? `/app/${first.slug}/dashboard` : "/workspaces");
  };

  const acceptAsSignedIn = async () => {
    setServerErrors({});
    setAccepting(true);
    try {
      const data = await api.post<AuthResponse>("/api/v1/invitations/accept/", { token });
      applySession(data);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setAccepting(false);
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setServerErrors({});
    setAccepting(true);
    try {
      const data = await api.post<AuthResponse>("/api/v1/invitations/accept/", {
        token,
        display_name: values.display_name,
        password: values.password,
      });
      applySession(data);
    } catch (error) {
      setServerErrors(fieldErrors(error));
      toast.error(errorMessage(error));
    } finally {
      setAccepting(false);
    }
  });

  if (loading) return null;

  return (
    <AuthLayout
      title="Accept your invitation"
      description={
        user
          ? `You are signed in as ${user.email}. Accept the invitation to join the workspace.`
          : "Set your name and password to join the workspace. Use the email address that received the invitation."
      }
      footer={
        !user ? (
          <>
            Already have an account?{" "}
            <Link
              href={`/login?next=/invitations/${token}`}
              className="font-medium text-[var(--brand)] hover:underline"
            >
              Sign in first
            </Link>
          </>
        ) : undefined
      }
    >
      {user ? (
        <Button
          className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
          onClick={acceptAsSignedIn}
          disabled={accepting}
        >
          {accepting ? "Accepting…" : "Accept invitation"}
        </Button>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field
            label="Full name"
            htmlFor="display_name"
            error={form.formState.errors.display_name?.message ?? serverErrors.display_name?.[0]}
          >
            <Input id="display_name" autoComplete="name" {...form.register("display_name")} />
          </Field>
          <Field
            label="Create a password"
            htmlFor="password"
            error={form.formState.errors.password?.message ?? serverErrors.password?.[0]}
            hint="At least 8 characters."
          >
            <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
          </Field>
          <Button
            type="submit"
            className="w-full bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90"
            disabled={accepting}
          >
            {accepting ? "Accepting…" : "Accept invitation"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
