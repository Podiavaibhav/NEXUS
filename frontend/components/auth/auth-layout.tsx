import Link from "next/link";
import { PanelsTopLeft } from "lucide-react";

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="auth-legacy flex min-h-dvh flex-col bg-muted/30">
      <header className="flex h-16 items-center px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2" aria-label="NEXUS Commerce home">
          <span className="grid size-7 place-items-center rounded-md bg-foreground text-background">
            <PanelsTopLeft className="size-4" />
          </span>
          <span className="text-sm font-semibold tracking-wide">NEXUS</span>
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-4">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            {description ? (
              <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
            ) : null}
            <div className="mt-6">{children}</div>
          </div>
          {footer ? <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
