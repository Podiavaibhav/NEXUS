"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Circle,
  CreditCard,
  Loader2,
  PackageCheck,
  Play,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage, newIdempotencyKey } from "@/lib/api";
import { ORDER_STATUS_LABELS, formatDateTime, formatMoney, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { Order, Payment } from "@/lib/types";

type ActionKind = "confirm" | "fail" | "start" | "ship" | "deliver" | "cancel";

const STEPS = [
  { key: "PENDING_PAYMENT", label: "Pending payment" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PROCESSING", label: "Processing" },
  { key: "SHIPPED", label: "Shipped" },
  { key: "DELIVERED", label: "Delivered" },
];

function paymentTone(status: Payment["status"]): "success" | "danger" | "warning" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED") return "danger";
  return "warning";
}

export default function OrderDetailPage() {
  const { org } = useOrg();
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const base = `/app/${org.slug}`;
  const orderKey = ["order", org.id, params.id];

  const order = useQuery({
    queryKey: orderKey,
    queryFn: () => api.get<Order>(`/api/v1/orders/${params.id}/`, org.id),
  });

  const action = useMutation({
    mutationFn: async (kind: ActionKind) => {
      const headers =
        kind === "confirm" || kind === "fail" ? { "Idempotency-Key": newIdempotencyKey() } : undefined;
      const body = kind === "fail" ? { reason: "Simulated failure from sandbox checkout" } : {};
      const pathMap: Record<ActionKind, string> = {
        confirm: "confirm-payment",
        fail: "fail-payment",
        start: "start-processing",
        ship: "ship",
        deliver: "deliver",
        cancel: "cancel",
      };
      return api.post<Order | { order: Order; payment: Payment; created: boolean }>(
        `/api/v1/orders/${params.id}/${pathMap[kind]}/`,
        body,
        org.id,
        headers,
      );
    },
    onSuccess: (data, kind) => {
      const updated = "order" in data ? data.order : (data as Order);
      queryClient.setQueryData(orderKey, updated);
      queryClient.invalidateQueries({ queryKey: ["orders", org.id] });
      queryClient.invalidateQueries({ queryKey: ["inventory", org.id] });
      queryClient.invalidateQueries({ queryKey: ["movements", org.id] });
      queryClient.invalidateQueries({ queryKey: ["analytics", org.id] });
      queryClient.invalidateQueries({ queryKey: ["notifications", org.id] });
      const messages: Record<ActionKind, string> = {
        confirm: "Payment confirmed. The order is confirmed.",
        fail: "Payment marked as failed. Stock stays reserved while you decide.",
        start: "Order moved to processing.",
        ship: "Order marked as shipped. Stock has left the warehouse.",
        deliver: "Order delivered.",
        cancel: "Order cancelled. Any reserved stock was released.",
      };
      toast.success(messages[kind]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (order.isLoading) return <LoadingState rows={6} />;
  if (order.isError || !order.data) {
    return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />;
  }
  const item = order.data;
  const canTakePayment = item.status === "PENDING_PAYMENT" || item.status === "PAYMENT_FAILED";
  const currentStepIndex = STEPS.findIndex((step) => step.key === item.status);
  const isCancelled = item.status === "CANCELLED";
  const busy = action.isPending;

  return (
    <div className="space-y-5">
      <PageHeader
        title={item.order_number}
        description={`Created ${formatDateTime(item.created_at)}${item.created_by_name ? ` by ${item.created_by_name}` : ""}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/orders`}>Back to orders</Link>
            </Button>
            {item.allowed_transitions.includes("PROCESSING") ? (
              <Button onClick={() => action.mutate("start")} disabled={busy}>
                <Play className="size-4" /> Start processing
              </Button>
            ) : null}
            {item.allowed_transitions.includes("SHIPPED") ? (
              <ConfirmDialog
                trigger={
                  <Button disabled={busy}>
                    <Truck className="size-4" /> Mark shipped
                  </Button>
                }
                title="Mark this order as shipped?"
                description="Shipped stock leaves the warehouse and reserved stock is reduced. This cannot be undone, and the order can no longer be cancelled."
                confirmLabel="Mark shipped"
                onConfirm={() => action.mutateAsync("ship")}
              />
            ) : null}
            {item.allowed_transitions.includes("DELIVERED") ? (
              <Button onClick={() => action.mutate("deliver")} disabled={busy}>
                <PackageCheck className="size-4" /> Mark delivered
              </Button>
            ) : null}
            {item.is_cancellable ? (
              <ConfirmDialog
                trigger={
                  <Button variant="outline" className="text-red-600" disabled={busy}>
                    <Ban className="size-4" /> Cancel order
                  </Button>
                }
                title="Cancel this order?"
                description="Cancelling releases any reserved stock. Confirmed or processing orders are cancelled permanently; this cannot be undone."
                confirmLabel="Cancel order"
                destructive
                onConfirm={() => action.mutateAsync("cancel")}
              />
            ) : null}
          </>
        }
      />

      {canTakePayment ? (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--brand)]/30 bg-[var(--brand-soft)]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CreditCard className="mt-0.5 size-5 text-[var(--brand)]" />
            <div>
              <p className="text-sm font-semibold">
                {item.status === "PAYMENT_FAILED" ? "Payment failed for this order" : "Waiting for payment"}
              </p>
              <p className="text-xs text-muted-foreground">
                Sandbox payment environment: no real money moves and no card details are collected. Use the buttons to simulate the provider result.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => action.mutate("confirm")} disabled={busy} className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Confirm payment
            </Button>
            <Button variant="outline" onClick={() => action.mutate("fail")} disabled={busy} className="text-red-600">
              <XCircle className="size-4" /> Simulate failure
            </Button>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fulfilment progress</CardTitle>
          <CardDescription>
            {isCancelled
              ? "This order was cancelled. Reserved stock, if any, has been released."
              : item.status === "PAYMENT_FAILED"
                ? "Payment failed. Confirm payment to move the order forward, or cancel it to release stock."
                : "Pending payment → Confirmed → Processing → Shipped → Delivered"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isCancelled ? (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <Ban className="size-4" /> Order cancelled on {formatDateTime(item.updated_at)}
            </div>
          ) : (
            <ol className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {STEPS.map((step, index) => {
                const done = currentStepIndex > index || item.status === "DELIVERED";
                const current = currentStepIndex === index;
                return (
                  <li key={step.key} className="flex flex-1 items-center gap-2">
                    <span
                      className={
                        done
                          ? "grid size-7 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"
                          : current
                            ? "grid size-7 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-white"
                            : "grid size-7 shrink-0 place-items-center rounded-full border bg-muted text-muted-foreground"
                      }
                    >
                      {done ? <CheckCircle2 className="size-4" /> : <Circle className="size-3.5" />}
                    </span>
                    <span className={current || done ? "text-sm font-medium" : "text-sm text-muted-foreground"}>
                      {step.label}
                    </span>
                    {index < STEPS.length - 1 ? <span className="hidden h-px flex-1 bg-border sm:block" /> : null}
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Items</CardTitle>
            <span data-testid="order-status">
              <StatusBadge label={ORDER_STATUS_LABELS[item.status] ?? item.status} tone={statusTone(item.status)} />
            </span>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Product</th>
                    <th className="px-3 py-2 text-right font-medium">Qty</th>
                    <th className="px-3 py-2 text-right font-medium">Unit price</th>
                    <th className="px-3 py-2 text-right font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {item.items.map((line) => (
                    <tr key={line.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-medium">{line.name_snapshot}</p>
                        <p className="font-mono text-xs text-muted-foreground">{line.sku_snapshot}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{line.quantity}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(line.unit_price_snapshot, item.currency_code)}</td>
                      <td className="px-3 py-2.5 text-right font-medium tabular-nums">{formatMoney(line.line_subtotal, item.currency_code)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatMoney(item.subtotal, item.currency_code)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Discount</dt>
                <dd className="tabular-nums">{formatMoney(item.discount_total, item.currency_code)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Tax</dt>
                <dd className="tabular-nums">{formatMoney(item.tax_total, item.currency_code)}</dd>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <dt>Grand total</dt>
                <dd className="tabular-nums">{formatMoney(item.grand_total, item.currency_code)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <Link href={`${base}/customers/${item.customer.id}`} className="font-medium hover:text-[var(--brand)]">
                {item.customer.name}
              </Link>
              <p className="text-muted-foreground">{item.customer.email || "No email"}</p>
              <p className="text-muted-foreground">{item.customer.phone || "No phone"}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Warehouse & notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">Warehouse: </span>
                {item.warehouse.name} <span className="font-mono text-xs text-muted-foreground">({item.warehouse.code})</span>
              </p>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Notes</p>
                <p className="mt-1 whitespace-pre-line text-muted-foreground">{item.notes || "No notes."}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Payment attempts</h2>
        {item.payments.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No payment attempts yet.
          </p>
        ) : (
          <DataTable>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Provider reference</TableHead>
                <TableHead>Failure reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {item.payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(payment.created_at)}</TableCell>
                  <TableCell className="text-sm">{payment.provider === "SANDBOX" ? "Sandbox" : payment.provider}</TableCell>
                  <TableCell>
                    <StatusBadge
                      label={payment.status === "SUCCEEDED" ? "Succeeded" : payment.status === "FAILED" ? "Failed" : "Pending"}
                      tone={paymentTone(payment.status)}
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(payment.amount, payment.currency_code)}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{payment.provider_reference || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{payment.failure_reason || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
        )}
      </div>
    </div>
  );
}
