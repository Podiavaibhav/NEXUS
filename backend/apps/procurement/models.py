from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.common.models import TimeStampedModel, UUIDModel


class PurchaseOrder(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        ORDERED = "ORDERED", "Ordered"
        PARTIALLY_RECEIVED = "PARTIALLY_RECEIVED", "Partially received"
        RECEIVED = "RECEIVED", "Received"
        CANCELLED = "CANCELLED", "Cancelled"

    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="purchase_orders"
    )
    purchase_order_number = models.CharField(max_length=32)
    supplier = models.ForeignKey(
        "suppliers.Supplier", on_delete=models.PROTECT, related_name="purchase_orders"
    )
    warehouse = models.ForeignKey(
        "warehouses.Warehouse", on_delete=models.PROTECT, related_name="purchase_orders"
    )
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.DRAFT)
    expected_delivery_date = models.DateField(null=True, blank=True)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="purchase_orders_created",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "purchase_order_number"],
                name="unique_po_number_per_org",
            ),
            models.CheckConstraint(condition=Q(subtotal__gte=0), name="po_subtotal_non_negative"),
        ]
        indexes = [
            models.Index(fields=["organization", "status"], name="po_org_status_idx"),
            models.Index(fields=["organization", "created_at"], name="po_org_created_idx"),
        ]

    def __str__(self):
        return self.purchase_order_number


class PurchaseOrderItem(UUIDModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="purchase_order_items"
    )
    purchase_order = models.ForeignKey(
        PurchaseOrder, on_delete=models.CASCADE, related_name="items"
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="purchase_order_items"
    )
    quantity_ordered = models.PositiveIntegerField()
    quantity_received = models.PositiveIntegerField(default=0)
    unit_cost_snapshot = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["purchase_order", "product"], name="unique_po_item_product"
            ),
            models.CheckConstraint(
                condition=Q(quantity_ordered__gte=1), name="po_item_ordered_positive"
            ),
            models.CheckConstraint(
                condition=Q(quantity_received__gte=0), name="po_item_received_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(quantity_received__lte=F("quantity_ordered")),
                name="po_item_received_not_above_ordered",
            ),
            models.CheckConstraint(
                condition=Q(unit_cost_snapshot__gte=0), name="po_item_cost_non_negative"
            ),
        ]

    @property
    def quantity_outstanding(self) -> int:
        return self.quantity_ordered - self.quantity_received


class GoodsReceipt(UUIDModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="goods_receipts"
    )
    purchase_order = models.ForeignKey(
        PurchaseOrder, on_delete=models.PROTECT, related_name="receipts"
    )
    idempotency_key = models.CharField(max_length=100)
    received_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    notes = models.CharField(max_length=500, blank=True)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-received_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "purchase_order", "idempotency_key"],
                name="unique_goods_receipt_idempotency_key",
            )
        ]
        indexes = [
            models.Index(fields=["organization", "received_at"], name="receipt_org_received_idx")
        ]


class GoodsReceiptItem(UUIDModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="goods_receipt_items"
    )
    receipt = models.ForeignKey(GoodsReceipt, on_delete=models.CASCADE, related_name="items")
    purchase_order_item = models.ForeignKey(
        PurchaseOrderItem, on_delete=models.PROTECT, related_name="receipt_items"
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="goods_receipt_items"
    )
    quantity = models.PositiveIntegerField()
    unit_cost_snapshot = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gte=1), name="receipt_item_quantity_positive"
            )
        ]

    created_at = models.DateTimeField(auto_now_add=True)
