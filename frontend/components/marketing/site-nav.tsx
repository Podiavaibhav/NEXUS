"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { NexusMark } from "@/components/shared/nexus-mark";
import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/marketing/nav-tabs";

const LINKS = [
  { href: "#platform", label: "Platform" },
  { href: "#operations", label: "How it works" },
  { href: "#security", label: "Security" },
  { href: "#faq", label: "FAQ" },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[#f8f1e9]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full items-center justify-between gap-4 px-5 sm:px-8 md:grid md:grid-cols-[1fr_auto_1fr] lg:px-10">
        <Link href="/" className="flex items-center gap-2.5 justify-self-start" aria-label="NEXUS Commerce home">
          <NexusMark className="size-8" />
          <span className="text-[15px] font-semibold tracking-[0.14em] text-foreground">NEXUS</span>
        </Link>

        <nav className="hidden justify-center md:flex" aria-label="Landing navigation">
          <NavTabs items={LINKS} active={active} onSelect={setActive} />
        </nav>

        <div className="hidden items-center gap-2 justify-self-end md:flex">
          <Button variant="ghost" size="sm" asChild className="h-9 rounded-full px-4 text-[13px]">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button
            size="sm"
            asChild
            className="h-9 rounded-full bg-[var(--ink)] px-4 text-[13px] text-white hover:bg-[var(--ink)]/85"
          >
            <Link href="/register">
              Get started <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          className="grid size-9 place-items-center rounded-full bg-white/80 shadow-[0_0_0_1px_var(--line)] md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-[var(--line)] bg-[#f8f1e9] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile landing navigation">
            {LINKS.map((link, index) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => {
                  setActive(index);
                  setOpen(false);
                }}
                className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-white"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" asChild className="rounded-full">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className="rounded-full bg-[var(--brand)] text-white hover:bg-[#d94e08]">
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
