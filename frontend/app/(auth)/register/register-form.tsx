"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { LoginVisual } from "@/components/auth/login-visual";
import { errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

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

export function RegisterForm({ fontClassName }: { fontClassName?: string }) {
  const { register } = useAuth();
  const router = useRouter();
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>({});
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { display_name: "", email: "", password: "", confirm_password: "" },
  });
  const nameError = form.formState.errors.display_name?.message ?? serverErrors.display_name?.[0];
  const emailError = form.formState.errors.email?.message ?? serverErrors.email?.[0];
  const passwordError = form.formState.errors.password?.message ?? serverErrors.password?.[0];
  const confirmError =
    form.formState.errors.confirm_password?.message ?? serverErrors.confirm_password?.[0];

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
    <div className={cn("nuvo-login register", fontClassName)}>
      <div className="page">
        <LoginVisual />

        <main className="side">
          <header className="topbar">
            <Link className="icon-btn menu" href="/" aria-label="Back to NEXUS home">
              <svg viewBox="0 0 11 10" fill="none" stroke="#333331" strokeWidth="1.35" strokeLinecap="butt">
                <path d="M10.5 5H.5M4.3 1.2 0.5 5l3.8 3.8" />
              </svg>
            </Link>
            <Link className="logo" href="/" aria-label="NEXUS home">
              NEXUS
            </Link>
            <Link className="icon-btn account" href="/login" aria-label="Sign in">
              <svg viewBox="0 0 10 12" fill="none" stroke="#A5A5A5" strokeWidth="1.1">
                <circle cx="5" cy="3.4" r="2.4" />
                <path d="M1.2 11.2c0-2.3 1.7-3.4 3.8-3.4s3.8 1.1 3.8 3.4z" />
              </svg>
            </Link>
          </header>

          <section className="hero">
            <h1>
              <span className="l1">Create your</span>{" "}
              <span className="l2">NEXUS commerce</span> <em>workspace.</em>
            </h1>
            <p>Start with your details. You will create a workspace in the next step.</p>

            <form onSubmit={onSubmit} className="login-form" noValidate>
              <div className="form-field">
                <label htmlFor="display_name">Full name</label>
                <input
                  id="display_name"
                  type="text"
                  autoComplete="name"
                  placeholder="Aarav Sharma"
                  className="form-input"
                  aria-invalid={nameError ? true : undefined}
                  {...form.register("display_name")}
                />
                {nameError ? (
                  <p className="form-error" role="alert">
                    {nameError}
                  </p>
                ) : null}
              </div>
              <div className="form-field">
                <label htmlFor="email">Work email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="form-input"
                  aria-invalid={emailError ? true : undefined}
                  {...form.register("email")}
                />
                {emailError ? (
                  <p className="form-error" role="alert">
                    {emailError}
                  </p>
                ) : null}
              </div>
              <div className="form-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  className="form-input"
                  aria-invalid={passwordError ? true : undefined}
                  {...form.register("password")}
                />
                {passwordError ? (
                  <p className="form-error" role="alert">
                    {passwordError}
                  </p>
                ) : null}
              </div>
              <div className="form-field">
                <label htmlFor="confirm_password">Confirm password</label>
                <input
                  id="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  className="form-input"
                  aria-invalid={confirmError ? true : undefined}
                  {...form.register("confirm_password")}
                />
                {confirmError ? (
                  <p className="form-error" role="alert">
                    {confirmError}
                  </p>
                ) : null}
              </div>
              <button type="submit" className="cta" disabled={form.formState.isSubmitting}>
                <span>{form.formState.isSubmitting ? "Creating account…" : "Create account"}</span>
                <span className="arrow" aria-hidden="true">
                  <svg viewBox="0 0 9 8" fill="none" stroke="#D0D0D0" strokeWidth="1.1">
                    <path d="M0 4h8M4.8 .8 8 4 4.8 7.2" />
                  </svg>
                </span>
              </button>
            </form>

            <p className="switch-line">
              Already have an account? <Link href="/login">Sign in</Link>
            </p>
          </section>

          <footer className="perks">
            <span>Sandbox payments only</span>
            <i aria-hidden="true">·</i>
            <span>Tenant isolation on the server</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
