import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  ClipboardList,
  CreditCard,
  FileDown,
  Lock,
  PackageCheck,
  PanelsTopLeft,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
} from "lucide-react";
import { SiteNav } from "@/components/marketing/site-nav";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "NEXUS Commerce — Run every part of your commerce operation in one workspace",
  description:
    "NEXUS is a multi-tenant commerce and inventory operations platform: catalogue, stock ledger, orders, sandbox payments, procurement, analytics, roles and audit in one workspace.",
};

const LIFECYCLE = [
  {
    step: "01",
    title: "Create the order",
    body: "Pick a customer, warehouse and products. The server prices each line and takes a snapshot of names, SKUs and prices.",
    effect: "Stock: reserved +qty · available −qty",
    icon: ShoppingCart,
  },
  {
    step: "02",
    title: "Confirm sandbox payment",
    body: "Every payment action carries an Idempotency-Key, so a retried request never takes money twice. No real money moves.",
    effect: "Order: Pending payment → Confirmed",
    icon: CreditCard,
  },
  {
    step: "03",
    title: "Pick, pack and ship",
    body: "Move a confirmed order into processing, then mark it shipped. Shipped orders leave the warehouse and reservations clear.",
    effect: "Stock: on hand −qty · reserved −qty",
    icon: Truck,
  },
  {
    step: "04",
    title: "Deliver or restock",
    body: "Mark orders delivered. When suppliers deliver, receive goods in full or in parts — each receipt posts stock once.",
    effect: "Receipt: on hand +qty · ledger entry",
    icon: PackageCheck,
  },
];

const FEATURES = [
  {
    icon: Boxes,
    title: "Inventory that cannot oversell",
    body: "Order creation locks stock rows inside one transaction. Available stock is always on hand minus reserved, and every change is written to an append-only movement ledger with separate on-hand and reserved deltas.",
    points: ["Row-level locks and atomic reservations", "Low-stock alerts at your reorder level", "OPENING, ADJUSTMENT_IN and ADJUSTMENT_OUT entries"],
  },
  {
    icon: ShoppingCart,
    title: "Orders with a clear state machine",
    body: "Orders start at Pending payment and follow one allowed path: Confirmed → Processing → Shipped → Delivered. Cancellation is allowed only before shipment, and it always releases reserved stock.",
    points: ["Failed payments keep the order open for a retry", "Cancel confirmed orders without losing stock", "Price, SKU and name snapshots on every line"],
  },
  {
    icon: ClipboardList,
    title: "Procurement and partial receipts",
    body: "Raise draft purchase orders, submit them to suppliers, and receive goods fully or in parts. Each receipt records what arrived and updates stock in the same transaction.",
    points: ["Full or partial receiving per line", "Duplicate receipts blocked by idempotency keys", "Automatic Partially received and Received status"],
  },
  {
    icon: BarChart3,
    title: "Analytics you can defend",
    body: "Revenue counts orders in Confirmed, Processing, Shipped or Delivered by creation date, inside the workspace timezone. Each metric ships with its definition, and every range can be exported to CSV.",
    points: ["Today, 7, 30 and 90 day or custom ranges", "Revenue trend and top products by revenue", "CSV exports safe from spreadsheet injection"],
  },
  {
    icon: Users,
    title: "Roles that match the job",
    body: "Staff can read the catalogue and create or process orders. Managers add suppliers, procurement and analytics. Admins and owners handle people, settings and the audit log.",
    points: ["Four roles with server-side enforcement", "Invite teammates with expiring links", "Ownership transfer without losing history"],
  },
  {
    icon: FileDown,
    title: "A ledger of who did what",
    body: "Important actions land in an audit log with the actor, resource, metadata and IP address. In-app notifications flag low stock, purchase orders due soon and order milestones.",
    points: ["Audit log for owners and admins", "Notifications for stock and procurement", "Data stays inside the workspace that owns it"],
  },
];

const ROLE_ROWS = [
  { capability: "Read catalogue, customers and inventory", owner: true, admin: true, manager: true, staff: true },
  { capability: "Create and process orders", owner: true, admin: true, manager: true, staff: true },
  { capability: "Edit products, warehouses, customers, stock", owner: true, admin: true, manager: true, staff: false },
  { capability: "Suppliers, purchase orders and goods receipts", owner: true, admin: true, manager: true, staff: false },
  { capability: "Analytics and CSV exports", owner: true, admin: true, manager: true, staff: false },
  { capability: "Team, invitations, workspace settings, audit log", owner: true, admin: true, manager: false, staff: false },
  { capability: "Transfer ownership or deactivate workspace", owner: true, admin: false, manager: false, staff: false },
];

const FAQS = [
  {
    q: "Are payments real?",
    a: "No. NEXUS ships with a sandbox payment provider. Confirming or failing a payment simulates the provider result, records a payment attempt, and moves the order through the real state machine. No card details are collected and no money moves.",
  },
  {
    q: "How does tenant isolation work?",
    a: "Every business record carries its workspace. The API resolves the workspace from the X-Organization-Id header and checks your active membership on the server before any query runs. Records from another workspace are never returned, even if you know their IDs.",
  },
  {
    q: "What happens if stock runs out between two checkouts?",
    a: "Stock rows are locked during order creation. If there is not enough available stock, the order is rejected as a whole — no partial reservations and no negative stock. The same protection is covered by a real-database concurrency test.",
  },
  {
    q: "Can I move my data out?",
    a: "Yes. Owners, admins and managers can export orders (by date range), products, inventory and customers as CSV files designed to open safely in spreadsheets.",
  },
];

function RoleMark({ allowed }: { allowed: boolean }) {
  return allowed ? (
    <Check className="mx-auto size-4 text-emerald-600" aria-label="Allowed" />
  ) : (
    <span className="text-muted-foreground" aria-label="Not allowed">
      —
    </span>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteNav />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-[0.35]"
            style={{
              backgroundImage:
                "linear-gradient(to right, oklch(0.9 0 0) 1px, transparent 1px), linear-gradient(to bottom, oklch(0.9 0 0) 1px, transparent 1px)",
              backgroundSize: "56px 56px",
              maskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black 40%, transparent 100%)",
              WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black 40%, transparent 100%)",
            }}
          />
          <div className="pointer-events-none absolute left-1/2 top-[-20%] -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[var(--brand-soft)] blur-3xl" />
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-16 sm:px-6 sm:pb-20 sm:pt-24">
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
                <Sparkles className="size-3.5 text-[var(--brand)]" />
                Multi-tenant commerce &amp; inventory operations
              </span>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-[var(--brand)]">
                Commerce operations, connected
              </p>
              <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Run every part of your commerce operation from one workspace.
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                NEXUS connects your catalogue, stock ledger, orders, payments, purchasing and analytics — so every sale
                and every receipt reconciles itself, and every number has a definition you can defend.
              </p>
              <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-11 w-full bg-[var(--brand)] px-6 text-white hover:bg-[var(--brand)]/90 sm:w-auto">
                  <Link href="/register">
                    Get started <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 w-full px-6 sm:w-auto">
                  <a href="#platform">Explore the platform</a>
                </Button>
              </div>
              <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                {["Atomic stock ledger", "Role-based access", "Server-side tenant isolation", "Audit log"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="size-4 text-[var(--brand)]" /> {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Lifecycle */}
        <section id="operations" className="scroll-mt-20 border-b bg-muted/30 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">From order to shelf</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Stock that stays true at every step.</h2>
              <p className="mt-3 text-muted-foreground">
                Most stock errors come from operations that half-happen. In NEXUS, the order, the payment, the shipment and
                the receipt each move stock the same way — inside one transaction with a ledger entry.
              </p>
            </div>
            <ol className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {LIFECYCLE.map((item) => (
                <li key={item.step} className="flex flex-col rounded-2xl border bg-background p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="grid size-9 place-items-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
                      <item.icon className="size-4" />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">{item.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  <p className="mt-4 rounded-md bg-muted px-2.5 py-1.5 font-mono text-[11px] text-foreground/80">{item.effect}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="platform" className="scroll-mt-20 border-b py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">The platform</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Everything operations needs. Nothing it doesn&apos;t.</h2>
              <p className="mt-3 text-muted-foreground">
                One connected system for the work that happens between a customer pressing buy and the stock arriving back
                on the shelf.
              </p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article key={feature.title} className="flex flex-col rounded-2xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
                  <span className="grid size-10 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                    <feature.icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                  <ul className="mt-4 space-y-1.5 border-t pt-4 text-sm">
                    {feature.points.map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-[var(--brand)]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Real dashboard */}
        <section id="preview" className="scroll-mt-20 border-b bg-muted/30 py-16 sm:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.35fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">Inside the workspace</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Your command centre, not a mock-up.</h2>
              <p className="mt-3 text-muted-foreground">
                The screen on the right is the real NEXUS dashboard, captured from a workspace filled by the demo seed.
                Setup progress, thirty-day revenue, low-stock alerts and recent orders come straight from workspace
                records — the same screens you use after signing in.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {[
                  "Revenue trend with the exact definition shown next to the numbers",
                  "Low-stock list with warehouse and reorder level",
                  "Recent orders with live status and totals",
                  "Guided setup checklist until the first order cycle is complete",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--brand)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-7 bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
                <Link href="/register">
                  Create your workspace <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-black/10 bg-background shadow-[0_30px_80px_-30px_rgba(15,23,42,0.35)]">
              <div className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5">
                <span className="flex gap-1.5" aria-hidden>
                  <span className="size-2.5 rounded-full bg-red-400/70" />
                  <span className="size-2.5 rounded-full bg-amber-400/70" />
                  <span className="size-2.5 rounded-full bg-emerald-500/70" />
                </span>
                <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">app / nexus-demo / dashboard</span>
              </div>
              <Image
                src="/screenshots/dashboard.png"
                alt="The NEXUS dashboard in a demo workspace, showing revenue, orders, low-stock alerts and recent orders."
                width={1600}
                height={1000}
                className="h-auto w-full"
                priority={false}
              />
            </div>
          </div>
          <p className="mx-auto mt-4 max-w-6xl px-4 text-xs text-muted-foreground sm:px-6">
            Captured from the live app with seeded demo data · sample data, not live customer metrics.
          </p>
        </section>

        {/* Security */}
        <section id="security" className="scroll-mt-20 bg-[#101418] py-16 text-white sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-start">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">Security &amp; tenancy</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Isolation enforced on the server. Roles enforced on every request.</h2>
                <p className="mt-4 text-sm leading-relaxed text-white/70">
                  NEXUS is built for teams that serve more than one business. Membership checks, permission checks and
                  workspace scoping happen in the API — not in the browser — and every sensitive action leaves an audit
                  trail.
                </p>
                <ul className="mt-7 space-y-4">
                  {[
                    {
                      icon: Lock,
                      title: "Workspace-scoped querysets",
                      body: "Each request resolves your membership from the X-Organization-Id header. Foreign records return 404, not leaks.",
                    },
                    {
                      icon: ShieldCheck,
                      title: "Short-lived sessions",
                      body: "Access tokens live 15 minutes in memory. Refresh tokens sit in an HttpOnly, SameSite cookie, rotate on use and are blacklisted on sign-out.",
                    },
                    {
                      icon: FileDown,
                      title: "Safe exports, clear audit",
                      body: "CSV exports neutralise formula injection. The audit log records actor, action, resource, metadata and IP.",
                    },
                  ].map((item) => (
                    <li key={item.title} className="flex gap-3">
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-sky-300">
                        <item.icon className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{item.title}</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-white/65">{item.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
                <div className="border-b border-white/10 px-5 py-4">
                  <p className="text-sm font-semibold">Role permissions</p>
                  <p className="text-xs text-white/55">What each workspace role can do. Enforced by the API.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-white/50">
                      <tr>
                        <th className="px-5 py-3 font-medium">Capability</th>
                        <th className="px-3 py-3 text-center font-medium">Owner</th>
                        <th className="px-3 py-3 text-center font-medium">Admin</th>
                        <th className="px-3 py-3 text-center font-medium">Manager</th>
                        <th className="px-3 py-3 text-center font-medium">Staff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {ROLE_ROWS.map((row) => (
                        <tr key={row.capability}>
                          <td className="px-5 py-3 text-white/85">{row.capability}</td>
                          <td className="px-3 py-3 text-center"><RoleMark allowed={row.owner} /></td>
                          <td className="px-3 py-3 text-center"><RoleMark allowed={row.admin} /></td>
                          <td className="px-3 py-3 text-center"><RoleMark allowed={row.manager} /></td>
                          <td className="px-3 py-3 text-center"><RoleMark allowed={row.staff} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-b py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand)]">Questions</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Good to know before you start.</h2>
            <div className="mt-8 divide-y rounded-2xl border bg-card px-5">
              {FAQS.map((item) => (
                <details key={item.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium sm:text-base">
                    {item.q}
                    <span className="text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl bg-[var(--brand)] px-6 py-12 text-center text-white sm:px-12 sm:py-16">
              <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/10 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-white/10 blur-2xl" />
              <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">Bring your operations into one place.</h2>
              <p className="relative mx-auto mt-3 max-w-xl text-sm text-white/80 sm:text-base">
                Create a workspace, add a product, record stock and place your first order in minutes. Invite your team
                when you are ready.
              </p>
              <div className="relative mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-11 w-full bg-white px-6 text-[var(--brand)] hover:bg-white/90 sm:w-auto">
                  <Link href="/register">
                    Get started <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 w-full border-white/40 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white sm:w-auto">
                  <Link href="/login">Sign in to a workspace</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-muted/30">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-md bg-foreground text-background">
                <PanelsTopLeft className="size-3.5" />
              </span>
              <span className="text-sm font-semibold tracking-[0.18em]">NEXUS</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Multi-tenant commerce and inventory operations. Stock, orders, payments, procurement and analytics in one
              workspace.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground" aria-label="Footer">
            <a href="#platform" className="hover:text-foreground">Platform</a>
            <a href="#operations" className="hover:text-foreground">How it works</a>
            <a href="#security" className="hover:text-foreground">Security</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
            <Link href="/login" className="hover:text-foreground">Sign in</Link>
            <Link href="/register" className="hover:text-foreground">Get started</Link>
          </nav>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© {new Date().getFullYear()} NEXUS Commerce.</p>
            <p>Payments run in a sandbox. No real money moves.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
