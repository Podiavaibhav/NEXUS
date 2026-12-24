"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, PackageCheck, Pencil, Send } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Field } from "@/components/shared/form-field";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shared/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, errorMessage, fieldErrors, newIdempotencyKey } from "@/lib/api";
import { MANAGEMENT_ROLES, PO_STATUS_LABELS, formatDate, formatDateTime, formatMoney, statusTone } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { GoodsReceipt, Paginated, PurchaseOrder } from "@/lib/types";

export default function PurchaseOrderDetailPage() {
  const { org, can } = useOrg();
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const base = `/app/${org.slug}`;
  const canManage = can(MANAGEMENT_ROLES);
  const poKey = ["purchase-order", org.id, params.id];

  const [receiveOpen, setReceiveOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [receiveNotes, setReceiveNotes] = useState("");
  const [receiveError, setReceiveError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey());

  const po = useQuery({
    queryKey: poKey,
    queryFn: () => api.get<PurchaseOrder>(`/api/v1/purchase-orders/${params.id}/`, org.id),
    enabled: canManage,
  });
  const receipts = useQuery({
    queryKey: ["purchase-order-receipts", org.id, params.id],
    queryFn: () =>
      api.get<Paginated<GoodsReceipt>>(`/api/v1/purchase-orders/${params.id}/receipts/`, org.id, {
        page_size: 100,
      }),
    enabled: canManage,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: poKey });
    queryClient.invalidateQueries({ queryKey: ["purchase-orders", org.id] });
    queryClient.invalidateQueries({ queryKey: ["purchase-order-receipts", org.id, params.id] });
    queryClient.invalidateQueries({ queryKey: ["inventory", org.id] });
    queryClient.invalidateQueries({ queryKey: ["movements", org.id] });
    queryClient.invalidateQueries({ queryKey: ["analytics", org.id] });
    queryClient.invalidateQueries({ queryKey: ["notifications", org.id] });
  };

  const transition = useMutation({
    mutationFn: async (kind: "submit" | "cancel") =>
      api.post<PurchaseOrder>(`/api/v1/purchase-orders/${params.id}/${kind}/`, {}, org.id),
    onSuccess: (updated, kind) => {
      queryClient.setQueryData(poKey, updated);
      invalidateAll();
      toast.success(kind === "submit" ? "Purchase order submitted to the supplier." : "Purchase order cancelled.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const receive = useMutation({
    mutationFn: (payload: { lines: { item: string; quantity: number }[]; notes: string }) =>
      api.post<{ receipt: GoodsReceipt; purchase_order: PurchaseOrder; created: boolean }>(
        `/api/v1/purchase-orders/${params.id}/receive/`,
        payload,
        org.id,
        { "Idempotency-Key": idempotencyKey },
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(poKey, data.purchase_order);
      invalidateAll();
      toast.success(
        data.created
          ? "Goods received. Stock and the movement ledger are updated."
          : "This receipt was already processed. No stock was added twice.",
      );
      setReceiveOpen(false);
      setReceiveNotes("");
      setQuantities({});
      setReceiveError(null);
      setIdempotencyKey(newIdempotencyKey());
    },
    onError: (error) => {
      const errors = fieldErrors(error);
      const first = Object.values(errors).flat()[0];
      setReceiveError(first ?? errorMessage(error));
    },
  });

  if (!canManage) {
    return (
      <ErrorState
        message="Procurement is not available for your role. Owners, admins and managers can view purchase orders."
      />
    );
  }
  if (po.isLoading) return <LoadingState rows={6} />;
  if (po.isError || !po.data) {
    return <ErrorState message={errorMessage(po.error)} onRetry={() => po.refetch()} />;
  }
  const item = po.data;
  const canReceive = item.status === "ORDERED" || item.status === "PARTIALLY_RECEIVED";
  const canCancel = item.status === "DRAFT" || item.status === "ORDERED";
  const outstandingItems = item.items.filter((line) => line.quantity_outstanding > 0);

  const openReceive = () => {
    const defaults: Record<string, string> = {};
    for (const line of item.items) defaults[line.id] = String(line.quantity_outstanding);
    setQuantities(defaults);
    setReceiveNotes("");
    setReceiveError(null);
    setIdempotencyKey(newIdempotencyKey());
    setReceiveOpen(true);
  };

  const submitReceive = () => {
    setReceiveError(null);
    const lines: { item: string; quantity: number }[] = [];
    for (const line of item.items) {
      const raw = quantities[line.id] ?? "0";
      const quantity = Number(raw);
      if (!Number.isInteger(quantity) || quantity < 0) {
        setReceiveError("Enter whole numbers of zero or more for each line.");
        return;
      }
      if (quantity > line.quantity_outstanding) {
        setReceiveError(`Cannot receive more than ${line.quantity_outstanding} outstanding for ${line.product.name}.`);
        return;
      }
      if (quantity > 0) lines.push({ item: line.id, quantity });
    }
    if (lines.length === 0) {
      setReceiveError("Enter a quantity of at least 1 for one or more lines.");
      return;
    }
    receive.mutate({ lines, notes: receiveNotes.trim() });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={item.purchase_order_number}
        description={`${item.supplier.name} → ${item.warehouse.name} (${item.warehouse.code})`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`${base}/procurement`}>Back to procurement</Link>
            </Button>
            {item.status === "DRAFT" ? (
              <>
                <Button variant="outline" asChild>
                  <Link href={`${base}/procurement/${item.id}/edit`}>
                    <Pencil className="size-4" /> Edit draft
                  </Link>
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button disabled={transition.isPending}>
                      <Send className="size-4" /> Submit to supplier
                    </Button>
                  }
                  title="Submit this purchase order?"
                  description="After you submit, the order can no longer be edited. You can still receive goods (fully or partially) or cancel it before any goods arrive."
                  confirmLabel="Submit purchase order"
                  onConfirm={() => transition.mutateAsync("submit")}
                />
              </>
            ) : null}
            {canReceive ? (
              <Button onClick={openReceive} className="bg-[var(--brand)] text-white hover:bg-[var(--brand)]/90">
                <PackageCheck className="size-4" /> Receive goods
              </Button>
            ) : null}
            {canCancel ? (
              <ConfirmDialog
                trigger={
                  <Button variant="outline" className="text-red-600" disabled={transition.isPending}>
                    <Ban className="size-4" /> Cancel PO
                  </Button>
                }
                title="Cancel this purchase order?"
                description={
                  item.status === "ORDERED"
                    ? "This purchase order has been sent to the supplier. You can cancel it only while no goods have been received."
                    : "The draft will be cancelled and cannot be reopened."
                }
                confirmLabel="Cancel purchase order"
                destructive
                onConfirm={() => transition.mutateAsync("cancel")}
              />
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Order lines</CardTitle>
            <span data-testid="po-status">
              <StatusBadge label={PO_STATUS_LABELS[item.status] ?? item.status} tone={statusTone(item.status)} />
            </span>
          </CardHeader>
          <CardContent>
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Ordered</TableHead>
                  <TableHead className="text-right">Received</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="text-right">Unit cost</TableHead>
                  <TableHead className="text-right">Line total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {item.items.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>
                      <p className="font-medium">{line.product.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{line.product.sku}</p>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{line.quantity_ordered}</TableCell>
                    <TableCell className="text-right tabular-nums">{line.quantity_received}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{line.quantity_outstanding}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(line.unit_cost_snapshot, org.currency_code)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatMoney(line.line_total, org.currency_code)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </DataTable>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-muted/60 px-4 py-3 text-sm">
              <span>Subtotal</span>
              <span className="text-base font-semibold tabular-nums">{formatMoney(item.subtotal, org.currency_code)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              <span className="text-muted-foreground">Supplier: </span>
              {item.supplier.name}
            </p>
            <p><span className="text-muted-foreground">Supplier email: </span>{item.supplier.email || "—"}</p>
            <p><span className="text-muted-foreground">Warehouse: </span>{item.warehouse.name}</p>
            <p>
              <span className="text-muted-foreground">Expected delivery: </span>
              {item.expected_delivery_date ? formatDate(item.expected_delivery_date) : "Not set"}
            </p>
            <p className="text-muted-foreground">
              Created {formatDateTime(item.created_at)}
              {item.created_by_name ? ` by ${item.created_by_name}` : ""}
            </p>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Notes</p>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">{item.notes || "No notes."}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Goods receipts</h2>
        {receipts.isLoading ? (
          <LoadingState rows={3} />
        ) : receipts.isError ? (
          <ErrorState message={errorMessage(receipts.error)} onRetry={() => receipts.refetch()} />
        ) : (receipts.data?.results.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No goods received yet. Receiving goods adds stock to {item.warehouse.name}.
          </p>
        ) : (
          <div className="space-y-3">
            {receipts.data?.results.map((receipt) => (
              <Card key={receipt.id}>
                <CardHeader className="flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-semibold">Receipt · {formatDateTime(receipt.received_at)}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {receipt.received_by_name ? `Received by ${receipt.received_by_name}` : "Received"}
                      {receipt.notes ? ` · ${receipt.notes}` : ""}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">Key {receipt.idempotency_key.slice(0, 8)}…</span>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y text-sm">
                    {receipt.items.map((line) => (
                      <li key={line.id} className="flex items-center justify-between py-2">
                        <span>
                          {line.product.name} <span className="font-mono text-xs text-muted-foreground">{line.product.sku}</span>
                        </span>
                        <span className="font-medium tabular-nums">+{line.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={receiveOpen} onOpenChange={setReceiveOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Receive goods</DialogTitle>
            <DialogDescription>
              Enter the quantity received for each line. Up to the outstanding quantity per line. Stock is added to {item.warehouse.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {item.items.map((line) => (
              <div key={line.id} className="grid grid-cols-[1fr_110px] items-center gap-3 rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">{line.product.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {line.product.sku} · {line.quantity_outstanding} outstanding of {line.quantity_ordered}
                  </p>
                </div>
                <Input
                  type="number"
                  min={0}
                  max={line.quantity_outstanding}
                  step={1}
                  value={quantities[line.id] ?? "0"}
                  onChange={(event) => setQuantities((prev) => ({ ...prev, [line.id]: event.target.value }))}
                  disabled={line.quantity_outstanding === 0}
                  aria-label={`Quantity received for ${line.product.name}`}
                />
              </div>
            ))}
            <Field label="Receipt notes" htmlFor="receipt-notes">
              <Input
                id="receipt-notes"
                placeholder="Invoice number, batch details, damage notes…"
                value={receiveNotes}
                onChange={(event) => setReceiveNotes(event.target.value)}
              />
            </Field>
            {outstandingItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">All lines are fully received.</p>
            ) : null}
            {receiveError ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                {receiveError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiveOpen(false)} disabled={receive.isPending}>
              Cancel
            </Button>
            <Button onClick={submitReceive} disabled={receive.isPending || outstandingItems.length === 0}>
              {receive.isPending ? "Receiving…" : "Post receipt"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
