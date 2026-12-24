"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, PanelsTopLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "#platform", label: "Platform" },
  { href: "#operations", label: "How it works" },
  { href: "#security", label: "Security" },
  { href: "#faq", label: "FAQ" },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="NEXUS Commerce home">
          <span className="grid size-8 place-items-center rounded-lg bg-foreground text-background">
            <PanelsTopLeft className="size-4" />
          </span>
          <span className="text-sm font-semibold tracking-[0.18em]">NEXUS</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Landing navigation">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          <Button size="sm" asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
            <Link href="/register">Get started</Link>
          </Button>
        </div>

        <button
          type="button"
          className="grid size-9 place-items-center rounded-lg border md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {open ? (
        <div className="border-t bg-background px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile landing navigation">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
