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
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";
import { SiteNav } from "@/components/marketing/site-nav";
import { NexusMark } from "@/components/shared/nexus-mark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
    span: "lg:col-span-3",
    tone: "white",
  },
  {
    icon: ShoppingCart,
    title: "Orders with a clear state machine",
    body: "Orders start at Pending payment and follow one allowed path: Confirmed → Processing → Shipped → Delivered. Cancellation is allowed only before shipment, and it always releases reserved stock.",
    points: ["Failed payments keep the order open for a retry", "Cancel confirmed orders without losing stock", "Price, SKU and name snapshots on every line"],
    span: "lg:col-span-3",
    tone: "soft",
  },
  {
    icon: ClipboardList,
    title: "Procurement and partial receipts",
    body: "Raise draft purchase orders, submit them to suppliers, and receive goods fully or in parts. Each receipt records what arrived and updates stock in the same transaction.",
    points: ["Full or partial receiving per line", "Duplicate receipts blocked by idempotency keys", "Automatic Partially received and Received status"],
    span: "lg:col-span-2",
    tone: "white",
  },
  {
    icon: BarChart3,
    title: "Analytics you can defend",
    body: "Revenue counts orders in Confirmed, Processing, Shipped or Delivered by creation date, inside the workspace timezone. Each metric ships with its definition, and every range can be exported to CSV.",
    points: ["Today, 7, 30 and 90 day or custom ranges", "Revenue trend and top products by revenue", "CSV exports safe from spreadsheet injection"],
    span: "lg:col-span-2",
    tone: "white",
  },
  {
    icon: Users,
    title: "Roles that match the job",
    body: "Staff can read the catalogue and create or process orders. Managers add suppliers, procurement and analytics. Admins and owners handle people, settings and the audit log.",
    points: ["Four roles with server-side enforcement", "Invite teammates with expiring links", "Ownership transfer without losing history"],
    span: "lg:col-span-2",
    tone: "soft",
  },
  {
    icon: FileDown,
    title: "A ledger of who did what",
    body: "Important actions land in an audit log with the actor, resource, metadata and IP address. In-app notifications flag low stock, purchase orders due soon and order milestones.",
    points: ["Audit log for owners and admins", "Notifications for stock and procurement", "Data stays inside the workspace that owns it"],
    span: "lg:col-span-6",
    tone: "white",
    wide: true,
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

function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[13px]",
        light ? "text-white/75" : "text-muted-foreground",
      )}
    >
      <span
        className="size-[7px] rounded-full bg-[var(--brand)] shadow-[0_0_0_3px_rgba(234,88,12,0.2)]"
        aria-hidden
      />
      {children}
    </span>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <li className="text-xs leading-4 text-[#3d4051]">{children}</li>;
}

function RoleMark({ allowed }: { allowed: boolean }) {
  return allowed ? (
    <Check className="mx-auto size-4 text-[#ff9d5c]" aria-label="Allowed" />
  ) : (
    <span className="text-white/35" aria-label="Not allowed">
      —
    </span>
  );
}

export default function Home() {
  return (
    <div className="bento-canvas flex min-h-dvh flex-col">
      <SiteNav />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute left-1/2 top-6 -z-10 h-72 w-[min(920px,92vw)] -translate-x-1/2 rounded-full bg-[#ffd9bd]/60 blur-3xl" />
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-16 text-center sm:px-6 sm:pb-20 sm:pt-24">
            <Eyebrow>
              <span className="font-medium uppercase tracking-[0.16em]">Commerce operations, connected</span>
            </Eyebrow>
            <h1 className="mx-auto mt-6 max-w-4xl text-[clamp(2.4rem,5.6vw,4.2rem)] font-medium leading-[1.06] tracking-[-0.045em] text-foreground">
              Run every part of your commerce operation from one workspace.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed tracking-[-0.01em] text-muted-foreground">
              NEXUS connects your catalogue, stock ledger, orders, payments, purchasing and analytics — so every sale
              and every receipt reconciles itself, and every number has a definition you can defend.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-11 w-full rounded-full bg-[var(--brand)] px-7 text-[15px] text-white shadow-[0_12px_26px_-12px_rgba(234,88,12,0.65)] hover:bg-[#d94e08] sm:w-auto"
              >
                <Link href="/register">
                  Get started <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-11 w-full rounded-full border-0 bg-white px-7 text-[15px] shadow-[0_0_0_1px_var(--line)] hover:bg-[#fff7f0] sm:w-auto"
              >
                <a href="#operations">Explore the platform</a>
              </Button>
            </div>
            <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-[#3d4051]">
              {["Atomic stock ledger", "Role-based access", "Server-side tenant isolation", "Audit log"].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--brand)]" /> {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Lifecycle */}
        <section id="operations" className="scroll-mt-24 pb-16 pt-6 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Eyebrow>From order to shelf</Eyebrow>
              <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] sm:text-[2.5rem] sm:leading-[1.1]">
                Stock that stays true at every step.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Most stock errors come from operations that half-happen. In NEXUS, the order, the payment, the shipment
                and the receipt each move stock the same way — inside one transaction with a ledger entry.
              </p>
            </div>
            <ol className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {LIFECYCLE.map((item) => (
                <li
                  key={item.step}
                  className="bento-tile flex flex-col p-5 transition-transform duration-300 hover:-translate-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-xl bg-[#fff0e4] text-[var(--brand)]">
                      <item.icon className="size-[18px]" />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground/80">{item.step}</span>
                  </div>
                  <h3 className="mt-4 text-[17px] font-medium tracking-[-0.02em]">{item.title}</h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  <p className="mt-4 border-t border-[var(--line)] pt-3 font-mono text-[11px] leading-4 text-[#3d4051]">
                    {item.effect}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Bento platform grid */}
        <section id="platform" className="scroll-mt-24 pb-16 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Eyebrow>The platform</Eyebrow>
              <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] sm:text-[2.5rem] sm:leading-[1.1]">
                Everything operations needs. Nothing it doesn&apos;t.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                One connected system for the work that happens between a customer pressing buy and the stock arriving
                back on the shelf.
              </p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
              {FEATURES.map((feature) => (
                <article
                  key={feature.title}
                  className={cn(
                    "flex min-w-0 flex-col p-6 transition-transform duration-300 hover:-translate-y-1",
                    feature.tone === "soft" ? "bento-tile bento-tile-soft" : "bento-tile",
                    feature.span,
                    feature.wide && "md:col-span-2 lg:flex-row lg:items-center lg:gap-8",
                  )}
                >
                  <div className={cn(feature.wide && "lg:max-w-md")}>
                    <span className="grid size-10 place-items-center rounded-xl bg-[#fff0e4] text-[var(--brand)] shadow-[0_0_0_1px_rgba(234,88,12,0.08)]">
                      <feature.icon className="size-5" />
                    </span>
                    <h3 className="mt-4 text-[19px] font-medium leading-snug tracking-[-0.025em]">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                  </div>
                  <ul
                    className={cn(
                      "mt-4 flex flex-wrap gap-x-4 gap-y-1.5",
                      feature.wide && "lg:mt-0 lg:flex-1 lg:justify-end",
                    )}
                  >
                    {feature.points.map((point) => (
                      <Chip key={point}>{point}</Chip>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Real dashboard, inside the bento grid */}
        <section id="preview" className="scroll-mt-24 pb-16 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Eyebrow>Inside the workspace</Eyebrow>
              <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] sm:text-[2.5rem] sm:leading-[1.1]">
                Your command centre, not a mock-up.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                The screen below is the real NEXUS dashboard, captured from a workspace filled by the demo seed. Setup
                progress, thirty-day revenue, low-stock alerts and recent orders come straight from workspace records —
                the same screens you use after signing in.
              </p>
            </div>

            <div className="bento-tile mt-10 p-2.5 sm:p-3">
              <div className="flex items-center gap-2 rounded-t-[18px] px-3 py-2">
                <span className="flex gap-1.5" aria-hidden>
                  <span className="size-2.5 rounded-full bg-[#f4a26b]/80" />
                  <span className="size-2.5 rounded-full bg-[#f7c98b]/80" />
                  <span className="size-2.5 rounded-full bg-[#7ddcb8]/80" />
                </span>
                <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">
                  app / nexus-demo / dashboard
                </span>
              </div>
              <div className="overflow-hidden rounded-[18px] bg-[#f6efe8] shadow-[0_0_0_1px_var(--line)]">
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
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Captured from the live app with seeded demo data · sample data, not live customer metrics.
            </p>

            <div className="mt-8 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                "Revenue trend with the exact definition shown next to the numbers",
                "Low-stock list with warehouse and reorder level",
                "Recent orders with live status and totals",
                "Guided setup checklist until the first order cycle is complete",
              ].map((item) => (
                <p
                  key={item}
                  className="flex items-start gap-2 text-[13px] leading-5 text-[#3d4051]"
                >
                  <Check className="mt-0.5 size-4 shrink-0 text-[var(--brand)]" />
                  <span>{item}</span>
                </p>
              ))}
            </div>

            <div className="mt-8 flex justify-center">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-[var(--ink)] px-7 text-[15px] text-white hover:bg-[var(--ink)]/85"
              >
                <Link href="/register">
                  Create your workspace <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="scroll-mt-24 pb-16 sm:pb-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="bento-tile-ink relative overflow-hidden rounded-[32px] px-6 py-12 text-white sm:px-10 sm:py-14 lg:px-12">
              <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-[var(--brand)]/25 blur-3xl" />
              <div className="relative grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-start">
                <div>
                  <Eyebrow light>Security &amp; tenancy</Eyebrow>
                  <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] sm:text-[2.4rem] sm:leading-[1.1]">
                    Isolation enforced on the server. Roles enforced on every request.
                  </h2>
                  <p className="mt-4 text-[15px] leading-relaxed text-white/65">
                    NEXUS is built for teams that serve more than one business. Membership checks, permission checks
                    and workspace scoping happen in the API — not in the browser — and every sensitive action leaves an
                    audit trail.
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
                        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#ffb37a]">
                          <item.icon className="size-4" />
                        </span>
                        <div>
                          <p className="text-sm font-medium">{item.title}</p>
                          <p className="mt-0.5 text-sm leading-relaxed text-white/60">{item.body}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="overflow-hidden rounded-[24px] bg-white/[0.05] shadow-[0_0_0_1px_rgba(255,255,255,0.1)]">
                  <div className="border-b border-white/10 px-5 py-4">
                    <p className="text-sm font-medium">Role permissions</p>
                    <p className="mt-0.5 text-xs text-white/50">What each workspace role can do. Enforced by the API.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead className="text-xs text-white/45">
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
                            <td className="px-5 py-3 text-white/80">{row.capability}</td>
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
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 pb-16 sm:pb-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center">
              <Eyebrow>Questions</Eyebrow>
              <h2 className="mt-4 text-3xl font-medium tracking-[-0.035em] sm:text-[2.4rem] sm:leading-[1.1]">
                Good to know before you start.
              </h2>
            </div>
            <div className="bento-tile mt-8 px-5 sm:px-7">
              {FAQS.map((item) => (
                <details key={item.q} className="group border-b border-[var(--line)] py-5 last:border-b-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium tracking-[-0.01em] sm:text-base">
                    {item.q}
                    <span
                      className="grid size-7 shrink-0 place-items-center text-[20px] font-normal leading-none text-[var(--brand)] transition-transform group-open:rotate-45"
                      aria-hidden
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="pb-16 sm:pb-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="bento-tile bento-tile-soft relative overflow-hidden rounded-[32px] px-6 py-12 text-center sm:px-12 sm:py-16">
              <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[#ffb98a]/50 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-[#ffd9bd]/60 blur-3xl" />
              <h2 className="relative text-3xl font-medium tracking-[-0.035em] sm:text-[2.5rem] sm:leading-[1.1]">
                Bring your operations into one place.
              </h2>
              <p className="relative mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                Create a workspace, add a product, record stock and place your first order in minutes. Invite your team
                when you are ready.
              </p>
              <div className="relative mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="h-11 w-full rounded-full bg-[var(--brand)] px-7 text-[15px] text-white shadow-[0_12px_26px_-12px_rgba(234,88,12,0.65)] hover:bg-[#d94e08] sm:w-auto"
                >
                  <Link href="/register">
                    Get started <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-11 w-full rounded-full border-0 bg-white px-7 text-[15px] shadow-[0_0_0_1px_var(--line)] hover:bg-white/70 sm:w-auto"
                >
                  <Link href="/login">Sign in to a workspace</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <NexusMark className="size-7 rounded-[9px] p-[5px]" />
              <span className="text-sm font-semibold tracking-[0.14em]">NEXUS</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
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
        <div className="border-t border-[var(--line)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© {new Date().getFullYear()} NEXUS Commerce.</p>
            <p>Payments run in a sandbox. No real money moves.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
