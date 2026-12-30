"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  ClipboardList,
  Package,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES, ORDER_STATUS_LABELS, formatDateTime, formatMoney, formatNumber, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { cn } from "@/lib/utils";
import type {
  AnalyticsOverview,
  InventoryBalance,
  Onboarding,
  OrderListItem,
  Paginated,
  RevenuePoint,
  TopProduct,
} from "@/lib/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Format an ISO date (YYYY-MM-DD) without timezone drift. */
function formatDay(value: string, withYear = false): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  const label = `${day} ${MONTHS[month - 1]}`;
  return withYear ? `${label} ${year}` : label;
}

function compactMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return String(value);
  }
}

function Panel({
  title,
  meta,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  meta?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Card className={cn("gap-0 py-0", className)}>
      <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5">
        <div className="min-w-0">
          <h2 className="font-heading text-[15px] font-medium leading-5 text-foreground">{title}</h2>
          {meta ? <p className="mt-1 text-[13px] leading-5 text-muted-foreground">{meta}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn("px-5 pb-5", bodyClassName)}>{children}</div>
    </Card>
  );
}

function ViewAllLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded-md text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      View all <ArrowRight className="size-3.5" />
    </Link>
  );
}

function Stat({
  label,
  value,
  hint,
  accent = false,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("bg-card px-5 py-4", className)}>
      <dt className="text-[13px] leading-5 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "mt-1.5 text-3xl font-medium leading-none tracking-tight tabular-nums",
          accent ? "text-[var(--brand)]" : "text-foreground",
        )}
      >
        {value}
      </dd>
      {hint ? <dd className="mt-2 text-xs leading-4 text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: { value?: string | number }[];
  label?: string | number;
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-popover-foreground shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
      <p className="font-mono text-[11px] text-muted-foreground">{formatDay(String(label ?? ""), true)}</p>
      <p className="mt-0.5 text-[13px] font-medium tabular-nums">
        {formatMoney(String(payload[0]?.value ?? 0), currency)}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { org, can } = useOrg();
  const isManager = can(MANAGEMENT_ROLES);

  const onboarding = useQuery({
    queryKey: ["onboarding", org.id],
    queryFn: () => api.get<Onboarding>(`/api/v1/organizations/${org.id}/onboarding/`),
  });

  const overview = useQuery({
    queryKey: ["analytics", org.id, "overview", "30d"],
    queryFn: () => api.get<AnalyticsOverview>("/api/v1/analytics/overview/", org.id, { range: "30d" }),
    enabled: isManager,
  });
  const revenue = useQuery({
    queryKey: ["analytics", org.id, "revenue", "30d"],
    queryFn: () => api.get<{ points: RevenuePoint[] }>("/api/v1/analytics/revenue/", org.id, { range: "30d" }),
    enabled: isManager,
  });
  const topProducts = useQuery({
    queryKey: ["analytics", org.id, "top-products", "30d"],
    queryFn: () => api.get<{ results: TopProduct[] }>("/api/v1/analytics/top-products/", org.id, { range: "30d" }),
    enabled: isManager,
  });

  const recentOrders = useQuery({
    queryKey: ["orders", org.id, "dashboard", "recent"],
    queryFn: () => api.get<Paginated<OrderListItem>>("/api/v1/orders/", org.id, { page_size: 6 }),
  });
  const lowStock = useQuery({
    queryKey: ["inventory", org.id, "dashboard", "low-stock"],
    queryFn: () =>
      api.get<Paginated<InventoryBalance>>("/api/v1/inventory/", org.id, {
        low_stock: true,
        page_size: 6,
      }),
  });

  const checklist = [
    { label: "Add a product", done: onboarding.data?.has_product, href: "products/new" },
    { label: "Create a warehouse", done: onboarding.data?.has_warehouse, href: "warehouses" },
    { label: "Add opening inventory", done: onboarding.data?.has_opening_inventory, href: "inventory" },
    { label: "Add a customer", done: onboarding.data?.has_customer, href: "customers/new" },
    { label: "Create an order", done: onboarding.data?.has_order, href: "orders/new" },
  ];
  const showChecklist = (onboarding.data?.completed ?? 5) < 5;
  const currency = org.currency_code;
  const base = `/app/${org.slug}`;
  const metrics = overview.data?.metrics;

  const revenuePoints = revenue.data?.points ?? [];
  const hasRevenue = revenuePoints.some((point) => Number(point.revenue) > 0 || point.orders > 0);
  const statusRows = overview.data?.order_status_breakdown ?? [];
  const maxStatus = Math.max(1, ...statusRows.map((row) => row.count));
  const products = topProducts.data?.results ?? [];
  const maxProductRevenue = Math.max(1, ...products.map((item) => Number(item.revenue || 0)));
  const lowStockRows = lowStock.data?.results ?? [];
  const recentRows = recentOrders.data?.results ?? [];

  const quickActions = [
    { label: "Create order", href: "orders/new", icon: ShoppingCart },
    { label: "View inventory", href: "inventory", icon: Boxes },
    ...(isManager
      ? [
          { label: "Add product", href: "products/new", icon: Package },
          { label: "New purchase order", href: "procurement/new", icon: ClipboardList },
        ]
      : []),
  ];

  const staffStats = [
    {
      label: "Orders",
      value: formatNumber(recentOrders.data?.count ?? 0),
      hint: "In this workspace",
    },
    {
      label: "Low-stock alerts",
      value: formatNumber(lowStock.data?.count ?? 0),
      hint: "At or below reorder level",
    },
    {
      label: "Your role",
      value: "Staff",
      hint: "Create and process orders; master data is read-only",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        description={`Stock, orders and revenue for ${org.name}`}
        actions={
          <>
            {isManager ? (
              <Button variant="ghost" asChild className="text-muted-foreground hover:text-foreground">
                <Link href={`${base}/analytics`}>Analytics</Link>
              </Button>
            ) : null}
            <Button asChild className="rounded-full bg-[var(--brand)] px-4 text-white shadow-[0_12px_26px_-14px_rgba(234,88,12,0.7)] hover:bg-[#d94e08]">
              <Link href={`${base}/orders/new`}>
                <ShoppingCart className="size-4" /> Create order
              </Link>
            </Button>
          </>
        }
      />

      {showChecklist ? (
        <Card className="bento-tile-soft gap-0 py-0">
          <div className="px-5 pb-4 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-heading text-[15px] font-medium leading-5">Set up your workspace</h2>
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                {onboarding.data ? `${onboarding.data.completed} of 5 done` : ""}
              </p>
            </div>
            <p className="mt-1 text-[13px] leading-5 text-muted-foreground">
              Five steps to run a full order-to-stock cycle
            </p>
            <div className="mt-4 flex gap-1" aria-hidden>
              {checklist.map((step) => (
                <span
                  key={step.label}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    step.done ? "bg-[var(--brand)]" : "bg-muted",
                  )}
                />
              ))}
            </div>
          </div>
          <ol className="grid gap-2 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-5">
            {checklist.map((step, index) => (
              <li key={step.label}>
                <Link
                  href={`${base}/${step.href}`}
                  className="flex h-11 items-center gap-2.5 rounded-lg border border-border/70 px-3 text-[13px] transition-colors hover:bg-muted/60"
                >
                  <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
                    {step.done ? (
                      <Check className="size-3.5 text-[var(--brand)]" />
                    ) : (
                      <span className="font-mono text-[11px] text-muted-foreground">{index + 1}</span>
                    )}
                  </span>
                  <span className={cn("truncate", step.done ? "text-muted-foreground" : "font-medium text-foreground")}>
                    {step.label}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {isManager ? (
        overview.isError ? (
          <ErrorState message={errorMessage(overview.error)} onRetry={() => overview.refetch()} />
        ) : overview.isLoading ? (
          <LoadingState rows={2} />
        ) : metrics ? (
          <>
            {/* Ledger strip: the month in four figures */}
            <Card className="gap-0 overflow-hidden py-0">
              <dl className="grid grid-cols-1 gap-px bg-border/70 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Revenue (30 days)"
                  value={formatMoney(metrics.revenue, currency)}
                  hint="Confirmed, processing, shipped or delivered"
                  accent
                />
                <Stat
                  label="Orders (30 days)"
                  value={formatNumber(metrics.orders_count)}
                  hint={`${metrics.qualifying_orders_count} count toward revenue`}
                />
                <Stat
                  label="Average order value"
                  value={formatMoney(metrics.average_order_value, currency)}
                  hint="Revenue ÷ qualifying orders"
                />
                <Stat
                  label="Inventory valuation"
                  value={formatMoney(metrics.inventory_valuation, currency)}
                  hint="On-hand × current cost price (estimate)"
                />
              </dl>
            </Card>

            <div className="grid gap-4 lg:grid-cols-12">
              <Panel
                title="Revenue trend"
                meta={`Qualifying orders by creation date · ${org.timezone}`}
                className="lg:col-span-8"
              >
                {revenue.isLoading ? (
                  <LoadingState rows={5} />
                ) : revenue.isError ? (
                  <ErrorState message={errorMessage(revenue.error)} onRetry={() => revenue.refetch()} />
                ) : !hasRevenue ? (
                  <EmptyState
                    className="h-80"
                    icon={TrendingUp}
                    title="No revenue yet"
                    description="Confirmed, processing, shipped or delivered orders from the last 30 days appear here."
                  />
                ) : (
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenuePoints} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(value: string) => formatDay(value)}
                          tick={{ fontSize: 11, fontFamily: "var(--font-geist-mono)", fill: "var(--muted-foreground)" }}
                          tickLine={false}
                          axisLine={false}
                          tickMargin={10}
                          minTickGap={32}
                        />
                        <YAxis
                          tickFormatter={(value: number) => compactMoney(Number(value), currency)}
                          tick={{ fontSize: 11, fontFamily: "var(--font-geist-mono)", fill: "var(--muted-foreground)" }}
                          tickLine={false}
                          axisLine={false}
                          width={56}
                          tickCount={5}
                        />
                        <Tooltip
                          cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
                          content={<ChartTooltip currency={currency} />}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="var(--brand)"
                          strokeWidth={2}
                          fill="var(--brand)"
                          fillOpacity={0.07}
                          dot={false}
                          activeDot={{ r: 3.5, strokeWidth: 2, stroke: "var(--card)", fill: "var(--brand)" }}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>

              <Panel
                title="Order status"
                meta="Orders created in the last 30 days"
                className="lg:col-span-4"
                action={
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {metrics.orders_count} total
                  </span>
                }
              >
                {statusRows.length === 0 ? (
                  <p className="py-2 text-[13px] text-muted-foreground">No orders in the last 30 days</p>
                ) : (
                  <ul className="space-y-0.5">
                    {statusRows.map((row) => (
                      <li key={row.status} className="flex h-9 items-center gap-3">
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            row.count === 0
                              ? "bg-border"
                              : {
                                  neutral: "bg-zinc-400",
                                  info: "bg-blue-500",
                                  success: "bg-emerald-500",
                                  warning: "bg-amber-500",
                                  danger: "bg-red-500",
                                }[statusTone(row.status)],
                          )}
                          aria-hidden
                        />
                        <span className="w-[116px] shrink-0 truncate text-[13px] text-secondary-foreground">
                          {ORDER_STATUS_LABELS[row.status] ?? row.status}
                        </span>
                        <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <span
                            className="block h-full rounded-full bg-foreground/20"
                            style={{ width: `${Math.round((row.count / maxStatus) * 100)}%` }}
                          />
                        </span>
                        <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-foreground">
                          {row.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <Panel
                title="Top products"
                meta="By revenue from qualifying orders, last 30 days"
                className="lg:col-span-7"
              >
                {topProducts.isLoading ? (
                  <LoadingState rows={4} />
                ) : topProducts.isError ? (
                  <ErrorState message={errorMessage(topProducts.error)} onRetry={() => topProducts.refetch()} />
                ) : products.length === 0 ? (
                  <EmptyState
                    title="No sales in this period"
                    description="Qualifying orders will rank products here."
                    icon={Package}
                  />
                ) : (
                  <ul className="divide-y divide-border/70">
                    {products.map((item, index) => {
                      const share = Math.round((Number(item.revenue || 0) / maxProductRevenue) * 100);
                      return (
                        <li key={item.product_id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-baseline justify-between gap-4">
                            <div className="flex min-w-0 items-baseline gap-3">
                              <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                                {index + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium leading-5 text-foreground">
                                  {item.name}
                                </p>
                                <p className="font-mono text-[11px] leading-4 text-muted-foreground">{item.sku}</p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-[13px] font-medium leading-5 tabular-nums text-foreground">
                                {formatMoney(item.revenue, currency)}
                              </p>
                              <p className="text-[11px] leading-4 text-muted-foreground">
                                {item.quantity_sold} {item.quantity_sold === 1 ? "unit" : "units"}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 ml-7 h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <div
                              className={cn(
                                "h-full rounded-full",
                                index === 0 ? "bg-[var(--brand)]" : "bg-foreground/15",
                              )}
                              style={{ width: `${Math.max(share, 2)}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>

              <Panel
                title="Low stock"
                meta="At or below reorder level"
                className="lg:col-span-5"
                action={<ViewAllLink href={`${base}/inventory?tab=low`} />}
              >
                {lowStock.isLoading ? (
                  <LoadingState rows={4} />
                ) : lowStock.isError ? (
                  <ErrorState message={errorMessage(lowStock.error)} onRetry={() => lowStock.refetch()} />
                ) : lowStockRows.length === 0 ? (
                  <EmptyState
                    title="Stock levels are healthy"
                    description="No product is at or below its reorder level right now."
                    icon={Boxes}
                  />
                ) : (
                  <ul className="divide-y divide-border/70">
                    {lowStockRows.map((row) => {
                      const reorder = Math.max(1, row.product.reorder_level);
                      const fill = Math.min(100, Math.round((row.available_quantity / reorder) * 100));
                      return (
                        <li key={row.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-baseline justify-between gap-4">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium leading-5">{row.product.name}</p>
                              <p className="truncate text-[11px] leading-4 text-muted-foreground">
                                {row.warehouse.name}
                              </p>
                            </div>
                            <p
                              className="shrink-0 font-mono text-xs tabular-nums text-foreground"
                              title={`${row.available_quantity} available, reorder level ${row.product.reorder_level}`}
                            >
                              {row.available_quantity}
                              <span className="text-muted-foreground"> / {row.product.reorder_level}</span>
                            </p>
                          </div>
                          <div
                            className="mt-2 h-1 overflow-hidden rounded-full bg-muted"
                            role="img"
                            aria-label={`${row.available_quantity} available against a reorder level of ${row.product.reorder_level}`}
                          >
                            <div
                              className={cn(
                                "h-full rounded-full",
                                row.available_quantity === 0 ? "bg-red-500/70" : "bg-amber-500",
                              )}
                              style={{ width: `${row.available_quantity === 0 ? 100 : fill}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          </>
        ) : null
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <dl className="grid grid-cols-1 gap-px bg-border/70 sm:grid-cols-3">
            {staffStats.map((stat) => (
              <Stat key={stat.label} label={stat.label} value={stat.value} hint={stat.hint} />
            ))}
          </dl>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel
          title="Recent orders"
          meta="Latest orders in this workspace"
          className="lg:col-span-8"
          action={<ViewAllLink href={`${base}/orders`} />}
        >
          {recentOrders.isLoading ? (
            <LoadingState rows={4} />
          ) : recentOrders.isError ? (
            <ErrorState message={errorMessage(recentOrders.error)} onRetry={() => recentOrders.refetch()} />
          ) : recentRows.length === 0 ? (
            <EmptyState
              title="No orders yet"
              description="Create an order to reserve stock and start the payment flow."
              icon={ShoppingCart}
              action={
                <Button asChild size="sm" className="rounded-full bg-[var(--brand)] px-4 text-white hover:bg-[#d94e08]">
                  <Link href={`${base}/orders/new`}>Create order</Link>
                </Button>
              }
            />
          ) : (
            <>
              <div className="-mx-2 hidden items-center justify-between gap-4 border-b border-border/70 px-2 pb-2 text-[11px] text-muted-foreground sm:flex">
                <span>Order</span>
                <span className="flex w-[264px] justify-between">
                  <span className="pl-3">Status</span>
                  <span>Total</span>
                </span>
              </div>
              <ul className="divide-y divide-border/70">
                {recentRows.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`${base}/orders/${order.id}`}
                      className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-medium leading-5 text-foreground">
                          {order.order_number}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {order.customer.name} · {order.warehouse.code} · {formatDateTime(order.created_at)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-4 sm:w-[264px] sm:justify-between">
                        <StatusBadge
                          label={ORDER_STATUS_LABELS[order.status] ?? order.status}
                          tone={statusTone(order.status)}
                        />
                        <span className="text-right font-mono text-[13px] font-medium tabular-nums text-foreground">
                          {formatMoney(order.grand_total, order.currency_code)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel title="Quick actions" className="lg:col-span-4 lg:self-start">
          <ul className="-my-1 divide-y divide-border/70">
            {quickActions.map((action) => (
              <li key={action.href}>
                <Link
                  href={`${base}/${action.href}`}
                  className="group -mx-2 flex h-10 items-center justify-between gap-3 rounded-lg px-2 text-[13px] font-medium text-foreground transition-colors hover:bg-muted/50"
                >
                  <span className="flex items-center gap-2.5">
                    <action.icon className="size-4 text-muted-foreground" />
                    {action.label}
                  </span>
                  <ArrowUpRight className="size-3.5 text-muted-foreground/70 transition-colors group-hover:text-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
