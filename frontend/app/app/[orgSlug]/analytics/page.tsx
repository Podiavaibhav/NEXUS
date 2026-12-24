"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Boxes, Download, IndianRupee, Loader2, ShoppingCart, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { MANAGEMENT_ROLES, ORDER_STATUS_LABELS, formatDate, formatMoney, formatNumber, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { AnalyticsOverview, RevenuePoint, TopProduct } from "@/lib/types";

type RangeKey = "today" | "7d" | "30d" | "90d" | "custom";

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "custom", label: "Custom" },
];

export default function AnalyticsPage() {
  const { org, can } = useOrg();
  const base = `/app/${org.slug}`;
  const canView = can(MANAGEMENT_ROLES);
  const [range, setRange] = useState<RangeKey>("30d");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);

  const customReady = range !== "custom" || (Boolean(dateFrom) && Boolean(dateTo) && dateFrom <= dateTo);
  const rangeParams =
    range === "custom"
      ? { range: "custom", date_from: dateFrom, date_to: dateTo }
      : { range };

  const overview = useQuery({
    queryKey: ["analytics", org.id, "overview", rangeParams],
    queryFn: () => api.get<AnalyticsOverview>("/api/v1/analytics/overview/", org.id, rangeParams),
    enabled: canView && customReady,
  });
  const revenue = useQuery({
    queryKey: ["analytics", org.id, "revenue", rangeParams],
    queryFn: () => api.get<{ points: RevenuePoint[] }>("/api/v1/analytics/revenue/", org.id, rangeParams),
    enabled: canView && customReady,
  });
  const topProducts = useQuery({
    queryKey: ["analytics", org.id, "top-products", rangeParams],
    queryFn: () => api.get<{ results: TopProduct[] }>("/api/v1/analytics/top-products/", org.id, rangeParams),
    enabled: canView && customReady,
  });

  const download = async (key: string, path: string, filename: string) => {
    setDownloading(key);
    try {
      await api.download(path, org.id, filename);
      toast.success(`${filename} downloaded.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(null);
    }
  };

  if (!canView) {
    return (
      <EmptyState
        title="Analytics are not available for your role"
        description="Owners, admins and managers can view analytics and export reports."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href={`${base}/dashboard`}>Back to overview</Link>
          </Button>
        }
      />
    );
  }

  const exportQuery =
    range === "custom"
      ? `?range=custom&date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
      : `?range=${range}`;
  const metrics = overview.data?.metrics;
  const activeRange = RANGE_OPTIONS.find((option) => option.key === range)?.label ?? range;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        description={`Revenue and stock insights for ${org.name}. Dates use the workspace timezone (${org.timezone}).`}
      />

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setRange(option.key)}
                className={
                  range === option.key
                    ? "rounded-md bg-background px-3 py-1.5 text-sm font-medium shadow-sm"
                    : "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                }
              >
                {option.label}
              </button>
            ))}
          </div>
          {range === "custom" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="w-auto" aria-label="From date" />
              <span className="text-sm text-muted-foreground">to</span>
              <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="w-auto" aria-label="To date" />
            </div>
          ) : null}
        </div>
        {range === "custom" && dateFrom && dateTo && dateFrom > dateTo ? (
          <p className="text-xs text-red-600">The start date must be on or before the end date.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={downloading === "orders" || !customReady} onClick={() => download("orders", `/api/v1/exports/orders/${exportQuery}`, "orders.csv")}>
            {downloading === "orders" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} Export orders
          </Button>
          <Button variant="outline" size="sm" disabled={downloading === "products"} onClick={() => download("products", "/api/v1/exports/products/", "products.csv")}>
            {downloading === "products" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} Export products
          </Button>
          <Button variant="outline" size="sm" disabled={downloading === "inventory"} onClick={() => download("inventory", "/api/v1/exports/inventory/", "inventory.csv")}>
            {downloading === "inventory" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} Export inventory
          </Button>
          <Button variant="outline" size="sm" disabled={downloading === "customers"} onClick={() => download("customers", "/api/v1/exports/customers/", "customers.csv")}>
            {downloading === "customers" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} Export customers
          </Button>
        </div>
      </div>

      {!customReady ? (
        <EmptyState title="Choose a custom date range" description="Pick a start date and an end date to load custom analytics." />
      ) : overview.isLoading ? (
        <LoadingState rows={6} />
      ) : overview.isError || !metrics ? (
        <ErrorState message={errorMessage(overview.error)} onRetry={() => overview.refetch()} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="gap-0 py-0">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Revenue · {activeRange}</p>
                  <IndianRupee className="size-4 text-[var(--brand)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{formatMoney(metrics.revenue, org.currency_code)}</p>
                <p className="mt-1 text-xs text-muted-foreground">From {metrics.qualifying_orders_count} qualifying orders</p>
              </CardContent>
            </Card>
            <Card className="gap-0 py-0">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Orders · {activeRange}</p>
                  <ShoppingCart className="size-4 text-[var(--brand)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{formatNumber(metrics.orders_count)}</p>
                <p className="mt-1 text-xs text-muted-foreground">All statuses, by creation date</p>
              </CardContent>
            </Card>
            <Card className="gap-0 py-0">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Average order value</p>
                  <TrendingUp className="size-4 text-[var(--brand)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{formatMoney(metrics.average_order_value, org.currency_code)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Revenue ÷ qualifying orders</p>
              </CardContent>
            </Card>
            <Card className="gap-0 py-0">
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Successful payments</p>
                  <IndianRupee className="size-4 text-[var(--brand)]" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{formatMoney(metrics.successful_payments_total, org.currency_code)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Sandbox payments succeeded in range</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Revenue trend</CardTitle>
                <CardDescription>Daily revenue from qualifying orders in the selected range.</CardDescription>
              </CardHeader>
              <CardContent>
                {revenue.isLoading ? (
                  <LoadingState rows={4} />
                ) : revenue.isError ? (
                  <ErrorState message={errorMessage(revenue.error)} onRetry={() => revenue.refetch()} />
                ) : (revenue.data?.points.length ?? 0) === 0 ? (
                  <EmptyState title="No revenue data" description="No qualifying orders fall inside this range." />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenue.data?.points ?? []} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="analyticsRevenueFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                        <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                        <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={60} />
                        <Tooltip
                          formatter={(value, name) =>
                            name === "revenue"
                              ? [formatMoney(String(value ?? 0), org.currency_code), "Revenue"]
                              : [String(value ?? 0), "Orders"]
                          }
                          labelFormatter={(label) => `Date: ${label}`}
                        />
                        <Area type="monotone" dataKey="revenue" stroke="var(--brand)" strokeWidth={2} fill="url(#analyticsRevenueFill)" isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Order status breakdown</CardTitle>
                <CardDescription>Orders created in the selected range.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {overview.data?.order_status_breakdown.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No orders in this range.</p>
                ) : (
                  overview.data?.order_status_breakdown.map((row) => (
                    <div key={row.status} className="flex items-center justify-between gap-2 text-sm">
                      <StatusBadge label={ORDER_STATUS_LABELS[row.status] ?? row.status} tone={statusTone(row.status)} />
                      <span className="font-medium tabular-nums">{row.count}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Top products by revenue</CardTitle>
                <CardDescription>From qualifying orders in the selected range.</CardDescription>
              </CardHeader>
              <CardContent>
                {topProducts.isLoading ? (
                  <LoadingState rows={4} />
                ) : topProducts.isError ? (
                  <ErrorState message={errorMessage(topProducts.error)} onRetry={() => topProducts.refetch()} />
                ) : (topProducts.data?.results.length ?? 0) === 0 ? (
                  <EmptyState title="No product sales" description="Qualifying orders in this range will rank products here." />
                ) : (
                  <DataTable>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Units sold</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topProducts.data?.results.map((item) => (
                        <TableRow key={item.product_id}>
                          <TableCell>
                            <p className="font-medium">{item.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{item.quantity_sold}</TableCell>
                          <TableCell className="text-right font-medium tabular-nums">{formatMoney(item.revenue, org.currency_code)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </DataTable>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Inventory & low stock</CardTitle>
                  <CardDescription>Current snapshot, not limited to the selected range.</CardDescription>
                </div>
                <Badge variant="outline" className="gap-1">
                  <Boxes className="size-3" /> {formatMoney(metrics.inventory_valuation, org.currency_code)}
                </Badge>
              </CardHeader>
              <CardContent>
                {(overview.data?.low_stock.length ?? 0) === 0 ? (
                  <EmptyState title="Stock levels are healthy" description="No product is at or below its reorder level." />
                ) : (
                  <DataTable>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Available</TableHead>
                        <TableHead className="text-right">Reorder level</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overview.data?.low_stock.map((row) => (
                        <TableRow key={row.product_id}>
                          <TableCell>
                            <p className="font-medium">{row.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{row.sku}</p>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{row.available_quantity}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.reorder_level}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </DataTable>
                )}
              </CardContent>
            </Card>
          </div>

          {overview.data?.definitions ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Metric definitions</CardTitle>
                <CardDescription>
                  Range {formatDate(overview.data.range.date_from)} – {formatDate(overview.data.range.date_to)} ({overview.data.range.timezone}).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  {Object.entries(overview.data.definitions).map(([key, value]) => (
                    <div key={key}>
                      <dt className="font-medium capitalize">{key.replaceAll("_", " ")}</dt>
                      <dd className="text-muted-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
